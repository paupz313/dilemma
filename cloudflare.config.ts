import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from '@astrojs/cloudflare/entrypoints/server' with { type: 'cf-worker' };

// Public site key of the Turnstile widget "dilemma". Local dev uses Cloudflare's
// test key, which always passes; its secret goes in .dev.vars (see .dev.vars.example).
const TURNSTILE_SITE_KEY = '0x4AAAAAAGxiSsPHvpY9nBA5';
const TURNSTILE_TEST_SITE_KEY = '1x00000000000000000000AA';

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
		},
		observability: {
			enabled: true,
		},
	},
}));
