import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

export const GET: APIRoute = async () => {
  const row = await env.DB.prepare('select 1 as ok').first<{ ok: number }>();
  return Response.json({ ok: true, db: row?.ok === 1 });
};
