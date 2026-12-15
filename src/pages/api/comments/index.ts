import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { listComments, postComment } from '../../../lib/comments';
import { isChoice } from '../../../lib/votes';
import { json, readJson } from '../../../lib/http';

/** GET /api/comments?dilemma=1&side=a&before=42 */
export const GET: APIRoute = async ({ url, locals }) => {
  const dilemmaId = Number(url.searchParams.get('dilemma'));
  const side = url.searchParams.get('side');
  const before = url.searchParams.has('before') ? Number(url.searchParams.get('before')) : null;
  if (!Number.isSafeInteger(dilemmaId) || !isChoice(side) || (before !== null && !Number.isSafeInteger(before))) {
    return json(400, { error: 'Invalid request' });
  }
  const outcome = await listComments(env.DB, locals.user, { dilemmaId, side, before });
  return outcome.ok ? json(200, outcome.value) : json(outcome.status, { error: outcome.error });
};

/** POST /api/comments { dilemmaId, side, body } */
export const POST: APIRoute = async ({ request, locals }) => {
  const input = await readJson(request);
  if (!input || !Number.isSafeInteger(input.dilemmaId) || !isChoice(input.side) || typeof input.body !== 'string') {
    return json(400, { error: 'Invalid request' });
  }
  const outcome = await postComment(env.DB, locals.user, {
    dilemmaId: input.dilemmaId as number,
    side: input.side,
    body: input.body.slice(0, 5000),
  });
  return outcome.ok ? json(201, outcome.value) : json(outcome.status, { error: outcome.error });
};
