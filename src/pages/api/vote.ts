import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getOpenDilemma } from '../../lib/dilemmas';
import { ensureGuestId } from '../../lib/guest';
import { verifyTurnstile } from '../../lib/turnstile';
import { castVote, isChoice } from '../../lib/votes';

const error = (status: number, message: string) =>
  Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });

export const POST: APIRoute = async ({ request, cookies, url }) => {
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

  const voterId = ensureGuestId(cookies);
  const results = await castVote(env.DB, { dilemmaId: dilemma.id, voterId, choice });
  return Response.json(results, { headers: { 'Cache-Control': 'no-store' } });
};
