// @ts-check
import { defineEcConfig } from 'astro-expressive-code';
import caddyfile from './src/grammars/caddyfile.tmLanguage.json' with { type: 'json' };
import { pluginSiteStyle } from './src/utils/expressiveCodeSiteStyle.mjs';

/**
 * Expressive Code options, for the Markdown code blocks and for its <Code> component
 * (used by "Cite this post"). They live here, not in astro.config.mjs, because the
 * component needs them in a file of their own once an option is a function.
 */
export default defineEcConfig({
	// Light is the base theme; dark follows the site's own toggle (data-theme on <html>),
	// not the OS setting.
	themes: ['vitesse-light', 'gruvbox-dark-medium'],
	themeCssSelector: (theme) => `[data-theme='${theme.type}']`,
	useDarkModeMediaQuery: false,

	// ```terminal is highlighted as bash and drawn as a terminal window. Every other block,
	// ```bash scripts included, gets the plain code frame.
	// Shiki has no Caddyfile grammar: this one is the Caddy project's own (VS Code
	// extension, MIT: src/grammars/caddyfile.LICENSE.txt).
	shiki: {
		langAlias: { terminal: 'bash' },
		langs: [caddyfile],
	},
	defaultProps: {
		frame: 'code',
		overridesByLang: { terminal: { frame: 'terminal' } },
	},

	// The site's card: rounded, soft shadow, the site's border and fonts.
	styleOverrides: {
		borderRadius: '18px',
		borderColor: 'var(--color-table-border)',
		codeFontFamily: 'var(--font-mono)',
		codeFontSize: 'var(--text-code)',
		codeLineHeight: '1.5',
		codePaddingBlock: '1.2rem',
		codePaddingInline: '1.35rem',
		uiFontFamily: 'var(--font-sans)',
		focusBorder: 'var(--color-accent)',
		// Marked lines ({6} after the language) in the site's amber, not the default blue.
		// Only the hue: Expressive Code still picks lightness and opacity for each theme.
		textMarkers: {
			markHue: '70',
		},
		frames: {
			frameBoxShadowCssValue: ({ theme }) =>
				theme.type === 'dark' ? '0 20px 45px rgba(2, 6, 23, 0.4)' : '0 20px 45px rgba(15, 23, 42, 0.14)',
		},
	},

	// Language pill, visible Copy pill, edge fades (src/utils/expressiveCodeSiteStyle.mjs).
	plugins: [pluginSiteStyle()],
});
