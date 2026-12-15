import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { deleteComment } from '../../../../lib/comments';
import { json } from '../../../../lib/http';

/** DELETE /api/comments/42 */
export const DELETE: APIRoute = async ({ params, locals }) => {
  const id = Number(params.id);
  if (!Number.isSafeInteger(id)) return json(400, { error: 'Invalid request' });
  const outcome = await deleteComment(env.DB, locals.user, id);
  return outcome.ok ? json(200, { deleted: true }) : json(outcome.status, { error: outcome.error });
};
