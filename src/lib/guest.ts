import type { AstroCookies } from 'astro';

/**
 * A returning guest is recognised by a random ID in a cookie, set on their
 * first vote. Phase 3 hands these votes over to Better Auth's anonymous user.
 */
const COOKIE = 'guest';
const ONE_YEAR = 60 * 60 * 24 * 365;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function readGuestId(cookies: AstroCookies): string | null {
  const value = cookies.get(COOKIE)?.value;
  return value && UUID.test(value) ? value : null;
}

/** Returns the guest's ID, creating the cookie if there is none. */
export function ensureGuestId(cookies: AstroCookies): string {
  const existing = readGuestId(cookies);
  if (existing) return existing;
  const id = crypto.randomUUID();
  cookies.set(COOKIE, id, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: ONE_YEAR });
  return id;
}
