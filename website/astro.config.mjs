// @ts-check
import { defineConfig } from 'astro/config';
import mermaid from 'astro-mermaid';
import starlight from '@astrojs/starlight';
import starlightLinksValidator from 'starlight-links-validator';
import starlightLlmsTxt from 'starlight-llms-txt';
import { readFileSync } from 'node:fs';

const maudeGrammar = JSON.parse(readFileSync(new URL('./src/grammars/maude.tmLanguage.json', import.meta.url), 'utf8'));

export default defineConfig({
	// The site is served under the repository name, so every link and asset carries `base`.
	site: 'https://re-cinq.github.io',
	base: '/spec-proof',
	integrations: [
		// astro-mermaid comes before starlight so it wraps the mermaid blocks before Starlight renders them.
		mermaid({ theme: 'default', autoTheme: true }),
		starlight({
			title: 'spec-proof',
			description: 'Find where your specs contradict each other, before the code does.',
			favicon: '/favicon.svg',
			social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/re-cinq/spec-proof' }],
			plugins: [starlightLinksValidator(), starlightLlmsTxt()],
			// Shiki has no Maude grammar, so the site brings its own.
			expressiveCode: { shiki: { langs: [maudeGrammar] } },
			customCss: ['./src/styles/re-cinq-tokens.css', './src/styles/custom.css'],
			sidebar: [
				{ label: 'Start here', items: [{ autogenerate: { directory: 'start' } }] },
				{ label: 'Tutorials', items: [{ autogenerate: { directory: 'tutorials' } }] },
				{ label: 'Concepts', items: [{ autogenerate: { directory: 'concepts' } }] },
				{ label: 'Reference', items: [{ autogenerate: { directory: 'reference' } }] },
			],
		}),
	],
});
