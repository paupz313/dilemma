import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { reportComment } from '../../../../lib/comments';
import { json } from '../../../../lib/http';

/** POST /api/comments/42/report */
export const POST: APIRoute = async ({ params, locals }) => {
  const id = Number(params.id);
  if (!Number.isSafeInteger(id)) return json(400, { error: 'Invalid request' });
  const outcome = await reportComment(env.DB, locals.user, id);
  return outcome.ok ? json(200, outcome.value) : json(outcome.status, { error: outcome.error });
};
