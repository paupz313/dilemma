import { env } from 'cloudflare:workers';

/**
 * Sends the sign-in email: a 6-digit code to type in the tab where the person
 * asked for it, and a link that fills the code in for them.
 * Local dev prints the email instead of sending it.
 */
export async function sendSignInEmail({ to, code, link }: { to: string; code: string; link: string }) {
  const subject = `Your sign-in code: ${code}`;
  const text = [
    `Your code for useless dilemmas is ${code}. It works for 15 minutes.`,
    '',
    `You can also open this link on the device where you asked for it:`,
    link,
    '',
    `If you didn't ask to sign in, you can ignore this email.`,
  ].join('\n');

  if (import.meta.env.DEV) {
    console.log(`\n[email to ${to}] ${subject}\n${text}\n`);
    return;
  }
  if (!env.EMAIL_FROM) throw new Error('EMAIL_FROM is not set: no sending domain yet');

  const html = `<!doctype html><html><body style="font-family: system-ui, sans-serif; color: #121212">
<p>Your code for useless dilemmas is</p>
<p style="font-size: 32px; font-weight: 800; letter-spacing: 0.15em; margin: 8px 0 16px">${code}</p>
<p>It works for 15 minutes. You can also <a href="${escapeHtml(link)}">sign in with this link</a> on the device where you asked for it.</p>
<p style="color: #5e5a50">If you didn't ask to sign in, you can ignore this email.</p>
</body></html>`;

  await env.EMAIL.send({
    from: { email: env.EMAIL_FROM, name: 'useless dilemmas' },
    to,
    subject,
    text,
    html,
  });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
