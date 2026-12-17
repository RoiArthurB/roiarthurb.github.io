// @ts-check
/**
 * The site's own look for Expressive Code blocks, as an Expressive Code plugin:
 * - a language pill on the block's top edge ("YAML", "Caddyfile"),
 * - the Copy button as a visible "Copy" / "Copied" pill on the same edge,
 * - fades at the edges of a long line while there is more to scroll to,
 * - in a terminal window that uses `$ ` prompts, output lines in the plain text colour, and
 *   a Copy button that copies the commands alone, without their `$`.
 *
 * Built on the plugin API (definePlugin, a render hook, baseStyles) so the copy logic,
 * frames and themes stay Expressive Code's. The CSS below the pill styles targets two of
 * its class names (`.copy`, `.feedback`): if an update renames them, the Copy pill looks
 * off but copying still works. Check against .impeccable/reference/ after an update.
 */
import { definePlugin, getCssVarName } from 'astro-expressive-code';
import { addClassName, getClassNames, h } from 'astro-expressive-code/hast';

/** Pill text for a fence language. Others print the language id in capitals. */
/** @type {Record<string, string>} */
const LABELS = {
	astro: 'Astro',
	bash: 'Bash',
	caddyfile: 'Caddyfile',
	css: 'CSS',
	diff: 'Diff',
	html: 'HTML',
	js: 'JavaScript',
	javascript: 'JavaScript',
	json: 'JSON',
	md: 'Markdown',
	sh: 'Shell',
	shell: 'Shell',
	toml: 'TOML',
	ts: 'TypeScript',
	typescript: 'TypeScript',
	tsx: 'TSX',
	yaml: 'YAML',
	yml: 'YAML',
};
/** Plain text, or a fence with no language: these get the "TXT" pill. */
const PLAIN_TEXT = new Set(['', 'plaintext', 'text', 'txt', 'plain']);

/** @param {string} language */
const labelFor = (language) => {
	const id = language.toLowerCase();
	if (PLAIN_TEXT.has(id)) return 'TXT';
	return LABELS[id] ?? id;
};

/** Expressive Code's CSS variable for a style setting, e.g. `--ec-brdWd` for borderWidth. */
/** @param {Parameters<typeof getCssVarName>[0]} setting */
const v = (setting) => `var(${getCssVarName(setting)})`;

const PILL = `
	position: absolute;
	top: 0;
	z-index: 3;
	transform: translateY(-50%);
	display: inline-flex;
	align-items: center;
	gap: 0.5rem;
	padding: 0.45rem 0.85rem;
	border: 1px solid var(--color-border);
	border-radius: 999px;
	background: var(--color-bg);
	box-shadow: var(--shadow-md);
	font-family: var(--font-sans);
	font-size: var(--text-label);
	font-weight: 700;
	line-height: 1;
`;

const baseStyles = `
	/* Room above each block for the pills that sit on its top edge. */
	.frame {
		margin-block: 2.5rem 2rem;
	}

	/* ---- Language pill ---- */
	.site-code-label {
		${PILL}
		inset-inline-start: 1rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--color-text-main);
		pointer-events: none;
		user-select: none;
	}
	.site-code-label::before {
		content: '';
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: var(--color-accent);
		box-shadow: 0 0 0 0.2rem color-mix(in srgb, var(--color-accent) 16%, transparent);
	}

	/* ---- Copy pill (Expressive Code's button, restyled) ---- */
	.copy {
		inset-block-start: 0;
		inset-inline-end: 1rem;
		transform: translateY(-50%);
		z-index: 3;
	}
	/* !important: Expressive Code hides the button until hover on mouse screens, through
	   CSS only (there is no option); the site keeps it visible. */
	.frame .copy button {
		${PILL}
		position: relative;
		top: auto;
		transform: none;
		opacity: 1 !important;
		width: auto !important;
		height: auto !important;
		color: var(--color-text-muted);
		transition:
			transform 0.2s ease,
			color 0.2s ease,
			background-color 0.2s ease,
			border-color 0.2s ease;
	}
	/* Its icon, hover tint and border ring: replaced by the word. */
	.frame .copy button div,
	.frame .copy button::before {
		display: none;
	}
	.frame .copy button::after {
		content: 'Copy';
		position: static;
		margin: 0;
		background: none;
		-webkit-mask-image: none;
		mask-image: none;
		line-height: 1;
	}
	.frame .copy button:hover {
		color: var(--color-accent);
	}
	.frame .copy button:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: 2px;
	}
	.frame .copy button:active {
		transform: scale(0.97);
	}
	.frame .copy:has(.feedback.show) button {
		color: var(--color-accent);
		background: var(--color-accent-light);
		border-color: color-mix(in srgb, var(--color-accent) 35%, transparent);
	}
	.frame .copy:has(.feedback.show) button::after {
		content: 'Copied';
	}
	/* The "Copied!" tooltip stays for screen readers (it is in an aria-live region) but
	   is hidden on screen: the pill already says it. */
	.frame .copy .feedback {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	/* ---- Fades at the edges of a long line ----
	   A long line is cut at the block's edge: fade that edge while there is more to
	   scroll to, so the cut reads as "scroll for more". CSS only: the fades follow the
	   code's own horizontal scroll (scroll-driven animation). Browsers without it, and
	   blocks that don't scroll, show no fades. */
	@supports (timeline-scope: --a) {
		.frame {
			timeline-scope: --site-code-x;
			--site-fade-top: ${v('borderWidth')};
		}
		/* Below the terminal title bar. */
		.frame.is-terminal {
			--site-fade-top: calc(2 * ${v('uiPaddingBlock')} + 2 * ${v('borderWidth')} + ${v('uiFontSize')} * ${v('uiLineHeight')});
		}
		.frame pre {
			scroll-timeline: --site-code-x inline;
		}
		.frame::before,
		.frame::after {
			content: '';
			position: absolute;
			z-index: 2;
			top: var(--site-fade-top);
			bottom: ${v('borderWidth')};
			width: 2.5rem;
			pointer-events: none;
			opacity: 0;
			animation: linear both;
			animation-timeline: --site-code-x;
		}
		.frame::before {
			left: ${v('borderWidth')};
			border-end-start-radius: ${v('borderRadius')};
			background: linear-gradient(to left, transparent, var(--code-background) 85%);
			animation-name: site-code-fade-start;
		}
		.frame::after {
			right: ${v('borderWidth')};
			border-end-end-radius: ${v('borderRadius')};
			background: linear-gradient(to right, transparent, var(--code-background) 85%);
			animation-name: site-code-fade-end;
		}
		.frame:not(.is-terminal)::before {
			border-start-start-radius: ${v('borderRadius')};
		}
		.frame:not(.is-terminal)::after {
			border-start-end-radius: ${v('borderRadius')};
		}
	}
	@keyframes site-code-fade-start {
		0% { opacity: 0; }
		5%, 100% { opacity: 1; }
	}
	@keyframes site-code-fade-end {
		0%, 95% { opacity: 1; }
		100% { opacity: 0; }
	}

	@media (max-width: 48em) {
		.frame {
			margin-block: 2.3rem 1.8rem;
		}
		.site-code-label,
		.frame .copy button {
			padding: 0.4rem 0.7rem;
		}
		.site-code-label {
			inset-inline-start: 0.75rem;
		}
		.copy {
			inset-inline-end: 0.75rem;
		}
		.frame::before,
		.frame::after {
			width: 2rem;
		}
	}
`;

/** A `$` prompt opening a line: `$ cmd`, or a bare `$`. */
const PROMPT = /^\$(\s|$)/;

/**
 * Sorts the lines of a terminal session. In a block with at least one `$` prompt, a line
 * is a command (`$ …`, or the continuation of one ending in `\`), a `#` comment, or
 * output. Without a prompt the whole block is commands and comments: no output.
 * @param {string[]} lines
 * @returns {('command' | 'comment' | 'output')[] | undefined} undefined without a prompt
 */
export const terminalLineKinds = (lines) => {
	if (!lines.some((line) => PROMPT.test(line))) return undefined;
	let continued = false;
	return lines.map((line) => {
		const isCommand = continued || PROMPT.test(line);
		continued = isCommand && /\\\s*$/.test(line);
		if (isCommand) return 'command';
		return /^\s*#/.test(line) ? 'comment' : 'output';
	});
};

/**
 * What Copy puts on the clipboard for a session with prompts: the commands only,
 * without their `$`, so the paste runs as is.
 * @param {string[]} lines
 * @param {('command' | 'comment' | 'output')[]} kinds
 */
const commandsToCopy = (lines, kinds) =>
	lines
		.filter((_, i) => kinds[i] === 'command')
		.map((line) => line.replace(PROMPT, ''))
		.filter((line) => line.trim() !== '')
		.join('\n');

/**
 * The first element under `node` whose tag is `tagName` and that has property `prop`.
 * @param {import('astro-expressive-code/hast').Element} node
 * @param {string} tagName
 * @param {string} prop
 * @returns {import('astro-expressive-code/hast').Element | undefined}
 */
const findElement = (node, tagName, prop) => {
	for (const child of node.children) {
		if (child.type !== 'element') continue;
		if (child.tagName === tagName && prop in child.properties) return child;
		const found = findElement(child, tagName, prop);
		if (found) return found;
	}
	return undefined;
};

/** @type {WeakMap<object, ReturnType<typeof terminalLineKinds>>} */
const kindsByBlock = new WeakMap();
/** @param {import('astro-expressive-code').ExpressiveCodeBlock} codeBlock */
const kindsOf = (codeBlock) => {
	if (!kindsByBlock.has(codeBlock)) {
		kindsByBlock.set(codeBlock, terminalLineKinds(codeBlock.getLines().map((line) => line.text)));
	}
	return kindsByBlock.get(codeBlock);
};

/**
 * Drop the token colours (inline `--0:…;--1:…` styles, one value per theme) under a node,
 * so its text takes the block's plain text colour in every theme.
 * @param {import('astro-expressive-code/hast').Element} node
 */
const dropTokenColours = (node) => {
	for (const child of node.children) {
		if (child.type !== 'element') continue;
		if (String(child.properties.style ?? '').startsWith('--')) delete child.properties.style;
		dropTokenColours(child);
	}
};

export function pluginSiteStyle() {
	return definePlugin({
		name: 'Site style',
		baseStyles,
		hooks: {
			postprocessRenderedBlock: ({ codeBlock, renderData }) => {
				const frame = renderData.blockAst;
				// `copy-describedby=<id>` in the meta string: the Copy button is described by
				// that element, e.g. a publication's title, so a list of blocks with one Copy
				// each says what each one copies.
				const describedBy = codeBlock.metaOptions.getString('copy-describedby');
				const copyButton = findElement(frame, 'button', 'dataCode');
				if (describedBy && copyButton) copyButton.properties.ariaDescribedBy = [describedBy];
				if (getClassNames(frame).includes('is-terminal')) {
					// Copy gives the commands alone. Expressive Code keeps the text to copy in the
					// button's data-code, with \x7F for line breaks; its frames plugin runs first.
					const kinds = kindsOf(codeBlock);
					if (kinds && copyButton) {
						const lines = codeBlock.getLines().map((line) => line.text);
						copyButton.properties.dataCode = commandsToCopy(lines, kinds).replace(/\n/g, '\x7F');
					}
					// A terminal window says what it is already: no pill.
					return;
				}
				const label = labelFor(codeBlock.language);
				// First in the frame, so a screen reader hears the language before the code.
				frame.children.unshift(h('span.site-code-label', label));
			},
			postprocessRenderedLine: ({ codeBlock, lineIndex, renderData }) => {
				if (codeBlock.props.frame !== 'terminal') return;
				// Bash colours make output look like code: show it as plain text.
				if (kindsOf(codeBlock)?.[lineIndex] === 'output') {
					addClassName(renderData.lineAst, 'site-output');
					dropTokenColours(renderData.lineAst);
				}
			},
		},
	});
}
