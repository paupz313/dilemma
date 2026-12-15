import type { APIContext, AstroCookies } from 'astro';
import { env } from 'cloudflare:workers';
import { getAuth, toSessionUser, type SessionUser } from './auth';
import { NAME_MAX, charCount, cleanText, moveVotes } from './users';

type Context = Pick<APIContext, 'request' | 'locals' | 'cookies'>;

/** Keeps the cookies Better Auth wants to set; the middleware adds them to the response. */
function keepCookies(locals: App.Locals, headers: Headers | undefined) {
  for (const cookie of headers?.getSetCookie() ?? []) locals.setCookies.push(cookie);
}

/** Reads the session from the request cookies. */
export async function loadUser(ctx: Context): Promise<SessionUser | null> {
  const { headers, response } = await getAuth().api.getSession({
    headers: ctx.request.headers,
    returnHeaders: true,
  });
  keepCookies(ctx.locals, headers);
  return response ? toSessionUser(response.user) : null;
}

/**
 * The signed-in user, or a new anonymous one. The only place anonymous users are
 * created: callers must have checked Turnstile first.
 */
export async function ensureUser(ctx: Context): Promise<SessionUser> {
  if (ctx.locals.user) return ctx.locals.user;
  const { headers, response } = await getAuth().api.signInAnonymous({
    headers: ctx.request.headers,
    returnHeaders: true,
  });
  if (!response) throw new Error('Could not create a guest');
  keepCookies(ctx.locals, headers);
  ctx.locals.user = toSessionUser(response.user);
  return ctx.locals.user;
}

/** Sets the name shown on someone's arguments. Accounts only. */
export async function renameUser(ctx: Context, rawName: unknown): Promise<{ ok: true; name: string } | { ok: false; status: number; error: string }> {
  const user = ctx.locals.user;
  if (!user || user.isAnonymous) return { ok: false, status: 401, error: 'Sign in first' };
  const name = typeof rawName === 'string' ? cleanText(rawName, { multiline: false }) : '';
  if (!name) return { ok: false, status: 400, error: 'Write a name' };
  if (charCount(name) > NAME_MAX) return { ok: false, status: 400, error: `Keep it under ${NAME_MAX} characters` };

  // Going through Better Auth keeps its session cookie cache in step with the new name.
  const { headers } = await getAuth().api.updateUser({
    headers: ctx.request.headers,
    body: { name },
    returnHeaders: true,
  });
  keepCookies(ctx.locals, headers);
  ctx.locals.user = { ...user, name };
  return { ok: true, name };
}

/** Rate limit on Better Auth requests, per IP. */
export async function underAuthLimit(request: Request): Promise<boolean> {
  const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
  const { success } = await env.AUTH_LIMIT.limit({ key: ip });
  return success;
}

// The phase 2 guest cookie. Votes made under it move to a Better Auth user the
// next time the person visits, then the cookie is deleted. Remove this at launch.
const GUEST_COOKIE = 'guest';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export async function retireGuestCookie(ctx: Context): Promise<void> {
  const cookies: AstroCookies = ctx.cookies;
  const value = cookies.get(GUEST_COOKIE)?.value;
  if (value === undefined) return;
  cookies.delete(GUEST_COOKIE, { path: '/' });
  if (!UUID.test(value)) return;

  const voted = await env.DB.prepare('SELECT 1 FROM votes WHERE voter_id = ? LIMIT 1').bind(value).first();
  if (!voted) return;
  const user = await ensureUser(ctx);
  await moveVotes(env.DB, value, user.id);
}
