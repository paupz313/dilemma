declare namespace App {
  interface Locals {
    /** The person making the request, from their Better Auth session. */
    user: import('./lib/auth').SessionUser | null;
    /** Cookies Better Auth set while handling the request, added to the response by the middleware. */
    setCookies: string[];
  }
}
