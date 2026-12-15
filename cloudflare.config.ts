import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from '@astrojs/cloudflare/entrypoints/server' with { type: 'cf-worker' };

// Public site key of the Turnstile widget "dilemma". Local dev uses Cloudflare's
// test key, which always passes; its secret goes in .dev.vars (see .dev.vars.example).
const TURNSTILE_SITE_KEY = '0x4AAAAAAGxiSsPHvpY9nBA5';
const TURNSTILE_TEST_SITE_KEY = '1x00000000000000000000AA';

// The address sign-in emails come from. It must be on a domain onboarded to
// Cloudflare Email Sending; until there is one, sign-in emails cannot be sent.
// Local dev prints the code to the console instead of sending it.
const EMAIL_FROM = '';

export default defineConfig(({ mode }) => ({
	worker: {
		name: "dilemma",
		compatibilityDate: "2026-12-08",
		compatibilityFlags: ['global_fetch_strictly_public'],
		entrypoint,
		env: {
			ASSETS: bindings.assets(),
			DB: bindings.d1({ id: "6fc06848-7760-45e2-aa92-ffbfe1d1ce59", name: "useless-dilemmas" }),
			TURNSTILE_SITE_KEY: bindings.text(mode === 'development' ? TURNSTILE_TEST_SITE_KEY : TURNSTILE_SITE_KEY),
			TURNSTILE_SECRET: bindings.secret(),
			BETTER_AUTH_SECRET: bindings.secret(),
			EMAIL: bindings.sendEmail(EMAIL_FROM ? { allowedSenderAddresses: [EMAIL_FROM] } : {}),
			EMAIL_FROM: bindings.text(EMAIL_FROM),
			// Per IP on sign-in requests, and per account on comments and reports.
			AUTH_LIMIT: bindings.rateLimit({ namespace: '1001', simple: { limit: 30, period: 60 } }),
			WRITE_LIMIT: bindings.rateLimit({ namespace: '1002', simple: { limit: 10, period: 60 } }),
		},
		observability: {
			enabled: true,
		},
	},
}));
