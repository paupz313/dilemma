import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getOpenDilemma } from '../../lib/dilemmas';
import { ensureUser } from '../../lib/session';
import { verifyTurnstile } from '../../lib/turnstile';
import { castVote, isChoice } from '../../lib/votes';

const error = (status: number, message: string) =>
  Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });

export const POST: APIRoute = async (ctx) => {
  const { request, url } = ctx;
  let input: { dilemmaId?: unknown; choice?: unknown; token?: unknown };
  try {
    input = await request.json();
  } catch {
    return error(400, 'Invalid request');
  }

  const { dilemmaId, choice, token } = input;
  if (!Number.isSafeInteger(dilemmaId) || !isChoice(choice) || typeof token !== 'string') {
    return error(400, 'Invalid request');
  }

  const human = await verifyTurnstile(token, {
    secret: env.TURNSTILE_SECRET,
    ip: request.headers.get('CF-Connecting-IP'),
    hostname: url.hostname,
  });
  if (!human) return error(403, 'Verification failed');

  const dilemma = await getOpenDilemma(env.DB, dilemmaId as number);
  if (!dilemma) return error(404, 'No such dilemma');

  // A guest's first vote creates their anonymous user; signing in later keeps the votes.
  const user = await ensureUser(ctx);
  const results = await castVote(env.DB, { dilemmaId: dilemma.id, voterId: user.id, choice });
  return Response.json(results, { headers: { 'Cache-Control': 'no-store' } });
};
