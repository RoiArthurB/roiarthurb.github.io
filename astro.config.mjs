// @ts-check

import mdx from '@astrojs/mdx';
import { unified } from '@astrojs/markdown-remark';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import rehypeExternalLinks from 'rehype-external-links';
import { rehypeGithubAlerts } from 'rehype-github-alerts';
import { visit } from 'unist-util-visit';
import githubLight from 'shiki/themes/github-light.mjs';
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';

// github-light's orange (parameters, some variables) is 3.5:1 on its white code
// background, under WCAG AA. A deeper orange of the same hue reaches 5.3:1. The dark
// theme (Gruvbox) stays as it is: the owner accepted its colours.
const githubLightAA = {
	...githubLight,
	colorReplacements: { '#e36209': '#b54a00' },
};

/** @type {import('rehype-github-alerts').DefaultBuildType} */
const calloutBuild = (alertOptions, originalChildren) => {
    return {
        type: 'element',
        tagName: 'div',
        properties: {
            className: ['callout'],
            dataCallout: alertOptions.keyword.toLowerCase(),
        },
        children: originalChildren,
    };
};

/** @param {import('hast').ElementContent} node */
const hasContent = (node) =>
	node.type === 'element' || (node.type === 'text' && node.value.trim() !== '');

// A Markdown table often leaves its top-left header cell blank (a row-label column).
// An empty <th> is announced as a blank header by screen readers, so it becomes a plain
// <td>: still in the header row, and styled like the headers (BlogPost.astro). A header
// row that is blank everywhere is left alone: the layout hides it.
function rehypeEmptyHeaderCells() {
	/** @param {import('hast').Root} tree */
	return (tree) => {
		visit(tree, 'element', (node) => {
			if (node.tagName !== 'thead') return;
			for (const row of node.children) {
				if (row.type !== 'element' || row.tagName !== 'tr') continue;
				const cells = row.children.filter(
					/** @returns {cell is import('hast').Element} */
					(cell) => cell.type === 'element' && cell.tagName === 'th',
				);
				const isEmpty = (/** @type {import('hast').Element} */ cell) => !cell.children.some(hasContent);
				if (cells.every(isEmpty)) continue;
				for (const cell of cells) if (isEmpty(cell)) cell.tagName = 'td';
			}
		});
	};
}

/**
 * Inline code that is one short token (`github-light`, `rehype-github-alerts`) gets a
 * class so CSS can keep it on one line: otherwise the browser breaks it after a hyphen
 * and it reads as two tokens.
 *
 * Inline code with spaces (a run of JVM flags) gets each short token wrapped in the same
 * class, so lines break only between tokens, never inside `-XX:+UseG1GC`. A run over 40
 * characters also gets `code-long`: CSS stops justifying its paragraph, or the line before
 * a token pushed to the next line would stretch wide.
 *
 * A token over 40 characters can't stay whole on a phone: it gets <wbr> break points
 * after `|`, `/` and `,`, so it breaks there instead of in the middle of a word.
 */
function rehypeInlineCodeTokens() {
	/** @param {string} value @returns {import('hast').Text} */
	const text = (value) => ({ type: 'text', value });
	/** @param {string} token @returns {import('hast').ElementContent[]} */
	const withBreaks = (token) =>
		token.split(/(?<=[|/,])(?=.)/).flatMap((piece, i) =>
			i === 0 ? [text(piece)] : [{ type: 'element', tagName: 'wbr', properties: {}, children: [] }, text(piece)],
		);
	/** @param {string} token @returns {import('hast').ElementContent[]} */
	const tokenNodes = (token) =>
		token.length > 40
			? withBreaks(token)
			: [{ type: 'element', tagName: 'span', properties: { className: ['code-token'] }, children: [text(token)] }];

	/** @param {import('hast').Root} tree */
	return (tree) => {
		visit(tree, 'element', (node, _index, parent) => {
			if (node.tagName !== 'code' || (parent && 'tagName' in parent && parent.tagName === 'pre')) return;
			if (!node.children.every((child) => child.type === 'text')) return;
			const value = node.children.map((child) => (child.type === 'text' ? child.value : '')).join('');
			if (value.length === 0) return;
			const current = node.properties.className;
			const classes = Array.isArray(current) ? current : [];
			if (!/\s/.test(value)) {
				if (value.length <= 40) node.properties.className = [...classes, 'code-token'];
				else node.children = withBreaks(value);
				return;
			}
			if (value.length > 40) node.properties.className = [...classes, 'code-long'];
			node.children = value
				.split(/(\s+)/)
				.filter((part) => part.length > 0)
				.flatMap((part) => (/^\s+$/.test(part) ? [text(part)] : tokenNodes(part)));
		});
	};
}

/**
 * Post images live in public/, which Astro's image pipeline never sees.
 * Give each local one its real size, so the browser reserves its space before
 * it arrives, and let it load only when the reader gets near it.
 * Sizes already written in the post are kept; SVGs keep their own sizing.
 *
 * Most posts write images as raw HTML <img> tags. Astro only parses raw HTML
 * after every plugin has run, so those tags are edited as text here.
 */
function rehypeLocalImages() {
	/** @typedef {{ width: number, height: number } | null} Size */
	/** @type {Map<string, Promise<Size>>} */
	const sizes = new Map();
	/** @type {(src: unknown) => src is string} */
	const isLocal = (src) => typeof src === 'string' && src.startsWith('/') && !src.startsWith('//');
	/** @param {string} src @returns {Promise<Size>} */
	const readSize = (src) => {
		const path = src.split(/[?#]/)[0];
		if (path.endsWith('.svg')) return Promise.resolve(null);
		let size = sizes.get(path);
		if (!size) {
			size = sharp(resolve(process.cwd(), 'public', path.slice(1))).metadata()
				.then(({ width, height }) => (width && height ? { width, height } : null))
				.catch(() => null);
			sizes.set(path, size);
		}
		return size;
	};

	const IMG_TAG = /<img\b[^>]*>/gi;
	const SRC_ATTR = /\ssrc\s*=\s*(["'])(.*?)\1/i;
	/** @param {string} tag @param {string} name */
	const hasAttr = (tag, name) => new RegExp(`\\s${name}\\s*=`, 'i').test(tag);
	/** @param {string} tag */
	const editTag = async (tag) => {
		const src = tag.match(SRC_ATTR)?.[2];
		if (!isLocal(src)) return tag;
		const add = [];
		if (!hasAttr(tag, 'width') && !hasAttr(tag, 'height')) {
			const size = await readSize(src);
			if (size) add.push(`width="${size.width}"`, `height="${size.height}"`);
		}
		if (!hasAttr(tag, 'loading')) add.push('loading="lazy"');
		if (!hasAttr(tag, 'decoding')) add.push('decoding="async"');
		return add.length ? tag.replace(/^<img\b/i, `<img ${add.join(' ')}`) : tag;
	};

	/** @param {any} tree hast tree, including the `raw` HTML nodes left by Markdown */
	return async (tree) => {
		/** @type {Promise<unknown>[]} */
		const jobs = [];
		visit(tree, (node) => {
			if (node.type === 'element' && node.tagName === 'img' && isLocal(node.properties?.src)) {
				const props = node.properties;
				props.loading ??= 'lazy';
				props.decoding ??= 'async';
				if (props.width == null && props.height == null) {
					jobs.push(readSize(props.src).then((/** @type {Size} */ size) => size && Object.assign(props, size)));
				}
			} else if (node.type === 'raw' && IMG_TAG.test(node.value)) {
				IMG_TAG.lastIndex = 0;
				const tags = node.value.match(IMG_TAG) ?? [];
				jobs.push(Promise.all(tags.map(editTag)).then((/** @type {string[]} */ edited) => {
					let i = 0;
					node.value = node.value.replace(IMG_TAG, () => edited[i++]);
				}));
			}
		});
		await Promise.all(jobs);
	};
}

/** @returns {import('astro').AstroIntegration} */
function fetchAvatarsIntegration() {
    return {
        name: 'fetch-avatars',
        hooks: {
            'astro:config:done': async ({ logger }) => {
                const avatarsDir = resolve(process.cwd(), 'public/avatars');
                await mkdir(avatarsDir, { recursive: true });

                /** @param {string} id @param {string | undefined} url */
                const downloadImage = async (id, url) => {
                    if (!url?.startsWith('http')) return;
                    const dest = resolve(avatarsDir, `${id}.webp`);
                    if (existsSync(dest)) return;
                    try {
                        const res = await fetch(url);
                        if (!res.ok) { logger.warn(`Failed to fetch image for ${id}: HTTP ${res.status}`); return; }
                        const buf = Buffer.from(await res.arrayBuffer());
                        await writeFile(dest, await sharp(buf).webp({ quality: 85 }).toBuffer());
                        logger.info(`Cached image for ${id}`);
                    } catch (e) {
                        logger.warn(`Failed to fetch image for ${id}: ${e instanceof Error ? e.message : e}`);
                    }
                };

                const dataDir = resolve(process.cwd(), 'src/data');
                const [authors, software] = await Promise.all([
                    readFile(resolve(dataDir, 'authors.json'), 'utf-8').then(JSON.parse),
                    readFile(resolve(dataDir, 'software.json'), 'utf-8').then(JSON.parse),
                ]);

                await Promise.all([
                    ...authors.map((/** @type {{ id: string, avatar?: string }} */ a) => downloadImage(a.id, a.avatar)),
                    ...software.map((/** @type {{ id: string, logo?: string }} */ s) => downloadImage(s.id, s.logo)),
                ]);
            }
        }
    };
}
/**
 * A post marked `publish: true` goes out to the feeds, the search index and Rogue Scholar,
 * which archives it for good. Drafting leftovers must not go with it: `<claude>` notes,
 * `[TODO…]` markers, and footnote references with no definition (they print as a
 * literal `[^cpu]`). `astro build` stops on them; `astro dev` only warns, so a draft
 * can still be previewed. Code blocks and inline code are skipped: a post may show
 * these as examples.
 *
 * @returns {import('astro').AstroIntegration}
 */
function unfinishedPostsIntegration() {
	const PUBLISHED = /^publish:\s*(?:true|True|TRUE)\s*(?:#.*)?$/m;
	const FENCE = /^\s*(`{3,}|~{3,})/;
	const INLINE_CODE = /(`+)(?:(?!\1).)+?\1/g;
	const FOOTNOTE_DEF = /^ {0,3}\[\^([^\]\s]+)\]:/;
	const FOOTNOTE_REF = /\[\^([^\]\s]+)\](?!:)/g;

	/** @param {string} source @returns {string[]} the problems, one line each */
	const findProblems = (source) => {
		const lines = source.replace(/\r\n?/g, '\n').split('\n');
		if (lines[0]?.trim() !== '---') return [];
		const end = lines.findIndex((line, i) => i > 0 && line.trim() === '---');
		if (end < 0 || !PUBLISHED.test(lines.slice(1, end).join('\n'))) return [];

		/** @type {string[]} */
		const problems = [];
		const defined = new Set();
		/** @type {{ id: string, line: number }[]} */
		const refs = [];
		/** @type {string | undefined} the open fence, e.g. "```" */
		let fence;
		for (let i = end + 1; i < lines.length; i++) {
			const raw = lines[i];
			const fenceMark = raw.match(FENCE)?.[1];
			if (fence) {
				if (fenceMark && fenceMark[0] === fence[0] && fenceMark.length >= fence.length && raw.trim() === fenceMark) fence = undefined;
				continue;
			}
			if (fenceMark) { fence = fenceMark; continue; }

			const line = raw.replace(INLINE_CODE, (code) => ' '.repeat(code.length));
			const n = i + 1;
			if (/<\/?claude\b/i.test(line)) problems.push(`line ${n}: note for Claude (<claude>)`);
			if (/\[\s*TODO\b/.test(line)) problems.push(`line ${n}: TODO marker`);
			const def = line.match(FOOTNOTE_DEF);
			if (def) defined.add(def[1].toLowerCase());
			for (const match of line.slice(def ? def[0].length : 0).matchAll(FOOTNOTE_REF)) {
				refs.push({ id: match[1], line: n });
			}
		}
		for (const { id, line } of refs) {
			if (!defined.has(id.toLowerCase())) problems.push(`line ${line}: footnote [^${id}] has no definition`);
		}
		return problems.sort((a, b) => parseInt(a.slice(5)) - parseInt(b.slice(5)));
	};

	return {
		name: 'unfinished-posts',
		hooks: {
			'astro:config:setup': async ({ command, logger }) => {
				if (command !== 'build' && command !== 'dev') return;
				const blogDir = resolve(process.cwd(), 'src/content/blog');
				const files = (await readdir(blogDir, { recursive: true }))
					.filter((file) => /\.mdx?$/.test(file))
					.sort();
				/** @type {string[]} */
				const report = [];
				for (const file of files) {
					const problems = findProblems(await readFile(resolve(blogDir, file), 'utf-8'));
					if (problems.length) report.push(`src/content/blog/${file}`, ...problems.map((p) => `  ${p}`));
				}
				if (!report.length) return;
				const message = `Published posts with drafting leftovers. Fix them, or set \`publish: false\` until they're ready:\n${report.join('\n')}`;
				if (command === 'build') throw new Error(message);
				logger.warn(message);
			},
		},
	};
}

// https://astro.build/config
export default defineConfig({
	site: 'https://arthurbrugiere.fr',
	base: process.env.BASE_PATH || '/',
	integrations: [
		mdx(),
		sitemap({
			// Tag addresses that aren't a slug (/tags/LLM/, /tags/meta%20quest/) are only
			// redirects to the slug page (/tags/llm/), so search engines shouldn't list them.
			filter: (page) => !/\/tags\/[^/]*[^a-z0-9/-][^/]*\/$/.test(page),
		}),
		fetchAvatarsIntegration(),
		unfinishedPostsIntegration(),
	],
	markdown: {
		shikiConfig: {
			themes: {
				light: githubLightAA,
				dark: 'gruvbox-dark-medium',
			},
		},
		// Astro 7.4 made Sätteri the default Markdown processor; it can't run rehype plugins,
		// so posts keep going through the remark/rehype one.
		processor: unified({
			rehypePlugins: [
				[rehypeGithubAlerts, { build: calloutBuild }],
				// Links to other sites open in a new tab, and say so to screen readers.
				// Links within the site, anchors and mailto: stay in the same tab. The hidden
				// text is kept out of search excerpts.
				[rehypeExternalLinks, {
					target: '_blank',
					rel: ['noopener', 'noreferrer'],
					content: { type: 'element', tagName: 'span', properties: { className: ['sr-only'], dataPagefindIgnore: '' }, children: [{ type: 'text', value: ' (opens in a new tab)' }] },
				}],
				rehypeEmptyHeaderCells,
				rehypeInlineCodeTokens,
				rehypeLocalImages,
			],
		}),
	},
	build: {
		// 'auto' inlines only small stylesheets and emits the rest as a shared,
		// cacheable file. 'always' re-sent the full CSS with every page.
		inlineStylesheets: 'auto',
	},
});