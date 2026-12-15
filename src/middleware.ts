import { defineMiddleware } from 'astro:middleware';
import { loadUser, retireGuestCookie } from './lib/session';

/** Better Auth handles its own routes; the health check needs no session. */
const SKIP = ['/api/auth/', '/api/health'];

export const onRequest = defineMiddleware(async (ctx, next) => {
  ctx.locals.user = null;
  ctx.locals.setCookies = [];
  if (!SKIP.some((prefix) => ctx.url.pathname.startsWith(prefix))) {
    ctx.locals.user = await loadUser(ctx);
    await retireGuestCookie(ctx);
  }

  const response = await next();
  if (!ctx.locals.setCookies.length) return response;
  // Appending in place keeps the cookies Astro adds itself from ctx.cookies.
  for (const cookie of ctx.locals.setCookies) response.headers.append('Set-Cookie', cookie);
  return response;
});
