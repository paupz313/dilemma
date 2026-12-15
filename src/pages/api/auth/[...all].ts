import type { APIRoute } from 'astro';
import { PUBLIC_AUTH_ROUTES, getAuth } from '../../../lib/auth';
import { underAuthLimit } from '../../../lib/session';

const BASE = '/api/auth';

export const ALL: APIRoute = async ({ request, url }) => {
  const route = `${request.method} ${url.pathname.slice(BASE.length)}`;
  if (!PUBLIC_AUTH_ROUTES.has(route)) return new Response('Not found', { status: 404 });
  if (request.method === 'POST' && !(await underAuthLimit(request))) {
    return Response.json({ message: 'Too many tries. Wait a minute.' }, { status: 429 });
  }
  return getAuth().handler(request);
};
