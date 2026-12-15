import { env } from 'cloudflare:workers';
import { betterAuth } from 'better-auth';
import { anonymous, captcha, emailOTP } from 'better-auth/plugins';
import { sendSignInEmail } from './email';
import { TURNSTILE_SIGN_IN_ACTION } from './turnstile';
import { moveVotes } from './users';

const DEV = import.meta.env.DEV;
const ONE_YEAR = 60 * 60 * 24 * 365;

/** The person behind a request, as the Worker sees it. Anonymous users are guests who voted. */
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  isAnonymous: boolean;
}

function createAuth() {
  return betterAuth({
    appName: 'useless dilemmas',
    database: env.DB,
    secret: env.BETTER_AUTH_SECRET,
    basePath: '/api/auth',
    // Production, every preview of this Worker, and the local dev server.
    baseURL: {
      allowedHosts: DEV
        ? ['localhost:*', '127.0.0.1:*']
        : ['dilemma.pauplat.workers.dev', '*-dilemma.pauplat.workers.dev'],
      protocol: DEV ? 'http' : 'https',
    },
    session: {
      expiresIn: ONE_YEAR,
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    advanced: {
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
    },
    plugins: [
      anonymous({
        // Anonymous users are only created by /api/vote, after Turnstile.
        // When one signs in, their votes move to the account they signed in to.
        onLinkAccount: async ({ anonymousUser, newUser }) => {
          await moveVotes(env.DB, anonymousUser.user.id, newUser.user.id);
        },
      }),
      emailOTP({
        otpLength: 6,
        expiresIn: 15 * 60,
        allowedAttempts: 5,
        storeOTP: 'hashed',
        sendVerificationOTP: async ({ email, otp, type }, ctx) => {
          if (type !== 'sign-in') return;
          const origin = ctx?.request ? new URL(ctx.request.url).origin : new URL(ctx!.context.baseURL).origin;
          const link = new URL('/signin', origin);
          link.searchParams.set('email', email);
          link.searchParams.set('code', otp);
          await sendSignInEmail({ to: email, code: otp, link: link.href });
        },
      }),
      // Cloudflare's test keys answer with no action and can't be reached from local dev.
      ...(DEV
        ? []
        : [
            captcha({
              provider: 'cloudflare-turnstile',
              secretKey: env.TURNSTILE_SECRET,
              endpoints: ['/email-otp/send-verification-otp'],
              expectedAction: TURNSTILE_SIGN_IN_ACTION,
            }),
          ]),
    ],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  return (instance ??= createAuth());
}

/**
 * The Better Auth routes the browser may call. Everything else, such as
 * update-user or sign-in/anonymous, only runs from the Worker's own functions.
 */
export const PUBLIC_AUTH_ROUTES = new Set([
  'GET /get-session',
  'POST /sign-out',
  'POST /email-otp/send-verification-otp',
  'POST /sign-in/email-otp',
]);

export function toSessionUser(user: { id: string; name: string; email: string; isAnonymous?: boolean | null }): SessionUser {
  return { id: user.id, name: user.name, email: user.email, isAnonymous: Boolean(user.isAnonymous) };
}
