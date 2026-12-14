import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from '@astrojs/cloudflare/entrypoints/server' with { type: 'cf-worker' };

export default defineConfig({
	worker: {
		name: "useless-dilemmas",
		compatibilityDate: "2026-12-08",
		compatibilityFlags: ['global_fetch_strictly_public'],
		entrypoint,
		env: {
			ASSETS: bindings.assets(),
			DB: bindings.d1({ id: "6fc06848-7760-45e2-aa92-ffbfe1d1ce59", name: "useless-dilemmas" }),
		},
		observability: {
			enabled: true,
		},
	},
});
