const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export const TURNSTILE_ACTION = 'vote';
/** Asking for a sign-in code. Checked by Better Auth's captcha plugin. */
export const TURNSTILE_SIGN_IN_ACTION = 'sign-in';

/** What Cloudflare's always-pass test site key hands out in local dev. */
const DEV_DUMMY_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';

interface Siteverify {
  success: boolean;
  hostname?: string;
  action?: string;
  'error-codes'?: string[];
  metadata?: { result_with_testing_key?: boolean };
}

/** Checks a Turnstile token with Cloudflare. Tokens are single-use and last five minutes. */
export async function verifyTurnstile(
  token: string,
  { secret, ip, hostname }: { secret: string; ip: string | null; hostname: string },
): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  // Local workerd can't reach siteverify from the cloud container.
  if (import.meta.env.DEV && token === DEV_DUMMY_TOKEN) return true;

  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);

  let result: Siteverify;
  try {
    const response = await fetch(SITEVERIFY, { method: 'POST', body });
    if (!response.ok) return false;
    result = await response.json();
  } catch (error) {
    console.error('Turnstile siteverify failed', error);
    return false;
  }
  if (!result.success) return false;

  // Cloudflare's test keys (local dev) answer for example.com with no action.
  if (result.metadata?.result_with_testing_key) return true;
  return result.action === TURNSTILE_ACTION && result.hostname === hostname;
}
