import type { APIRoute } from 'astro';
import { json, readJson } from '../../lib/http';
import { renameUser } from '../../lib/session';

/** POST /api/name { name } */
export const POST: APIRoute = async (ctx) => {
  const input = await readJson(ctx.request);
  const outcome = await renameUser(ctx, input?.name);
  return outcome.ok ? json(200, { name: outcome.name }) : json(outcome.status, { error: outcome.error });
};
