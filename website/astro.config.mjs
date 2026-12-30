// @ts-check
import { defineConfig } from 'astro/config';
import mermaid from 'astro-mermaid';
import starlight from '@astrojs/starlight';
import starlightLinksValidator from 'starlight-links-validator';
import starlightLlmsTxt from 'starlight-llms-txt';
import { readFileSync } from 'node:fs';

const grammar = (name) => JSON.parse(readFileSync(new URL(`./src/grammars/${name}.tmLanguage.json`, import.meta.url), 'utf8'));

// What a report says in colour: a part of the report grammar, its colour on a dark and on a light page, and its weight.
const reportColours = [
	['heading', '#82AAFF', '#3B61B0', 'bold'],
	['ok', '#7FDB8A', '#1A7F37', 'bold'],
	['bad', '#FF6B6B', '#C4212B', 'bold'],
	['warn', '#FFCB6B', '#9A6700', 'bold'],
	['ref', '#7FDBCA', '#096E72', ''],
	['word', '#C792EA', '#8844AE', ''],
	['then', '#919F9F', '#5F636F', ''],
	['note', '#919F9F', '#5F636F', 'italic'],
	['state', '#B4BFD3', '#5F636F', ''],
	['step', '#D6DEEB', '#403F53', 'bold'],
	['said', '#ECC48D', '#7A5200', ''],
];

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
			// Shiki has no grammar for Maude or for what spec-proof prints, so the site brings its own.
			expressiveCode: {
				shiki: { langs: [grammar('maude'), grammar('report')] },
				// Long lines wrap under their own indent, so nothing has to be scrolled sideways to be read.
				defaultProps: { overridesByLang: { 'report,sh,maude': { wrap: true, preserveIndent: true } } },
				customizeTheme: (theme) => {
					theme.settings.push(...reportColours.map(([scope, dark, light, fontStyle]) => ({ scope: [`report.${scope}`], settings: { foreground: theme.type === 'dark' ? dark : light, fontStyle } })));
					return theme;
				},
			},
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
