// @ts-check

import mdx from '@astrojs/mdx';
import expressiveCode from 'astro-expressive-code';
import { unified } from '@astrojs/markdown-remark';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import rehypeExternalLinks from 'rehype-external-links';
import rehypeRaw from 'rehype-raw';
import { rehypeGithubAlerts } from 'rehype-github-alerts';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified as unifiedProcessor } from 'unified';
import { visit } from 'unist-util-visit';
import { parse as parseYaml } from 'yaml';
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';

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

// A code fence's meta string (the `{6}` in ```desktop {6}, which marks line 6) is kept
// in node.data, which rehype-raw drops when it rebuilds the tree. Expressive Code also
// reads it from a `metastring` attribute, which survives: copy it there first.
function rehypeKeepCodeMeta() {
	/** @param {import('hast').Root} tree */
	return (tree) => {
		visit(tree, 'element', (node) => {
			const meta = /** @type {{ meta?: string } | undefined} */ (node.data)?.meta;
			if (node.tagName === 'code' && meta) node.properties.metastring = meta;
		});
	};
}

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
 * Runs after rehype-raw, so the raw HTML <img> tags most posts use are elements here too.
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

	/** @param {import('hast').Root} tree */
	return async (tree) => {
		/** @type {Promise<unknown>[]} */
		const jobs = [];
		visit(tree, 'element', (node) => {
			const props = node.properties;
			const src = props.src;
			if (node.tagName !== 'img' || !isLocal(src)) return;
			props.loading ??= 'lazy';
			props.decoding ??= 'async';
			if (props.width == null && props.height == null) {
				jobs.push(readSize(src).then((size) => size && Object.assign(props, size)));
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
 * can still be previewed.
 *
 * The post is read with the same Markdown parser as the site (remark, with GitHub's
 * extensions), so code blocks and inline code, where a post may show these as examples,
 * are skipped by construction. An undefined footnote reference is exactly what that
 * parser leaves as literal `[^id]` text.
 *
 * @returns {import('astro').AstroIntegration}
 */
function unfinishedPostsIntegration() {
	const markdown = unifiedProcessor().use(remarkParse).use(remarkGfm);

	/** @param {string} source @returns {string[]} the problems, one line each */
	const findProblems = (source) => {
		const lines = source.replace(/\r\n?/g, '\n').split('\n');
		if (lines[0]?.trim() !== '---') return [];
		const end = lines.findIndex((line, i) => i > 0 && line.trim() === '---');
		if (end < 0) return [];
		/** @type {unknown} */
		let data;
		try {
			data = parseYaml(lines.slice(1, end).join('\n'));
		} catch {
			return []; // Astro reports broken frontmatter itself.
		}
		if (!data || typeof data !== 'object' || /** @type {{ publish?: unknown }} */ (data).publish !== true) return [];

		// The frontmatter becomes blank lines, so line numbers stay the file's own.
		const body = '\n'.repeat(end + 1) + lines.slice(end + 1).join('\n');
		/** @type {Map<string, number>} each problem, at its first line */
		const problems = new Map();
		/** @param {number | undefined} line @param {string} problem */
		const report = (line, problem) => {
			const key = `line ${line ?? '?'}: ${problem}`;
			if (!problems.has(key)) problems.set(key, line ?? 0);
		};
		visit(markdown.parse(body), (node) => {
			const line = node.position?.start.line;
			if (node.type === 'html' && /<\/?claude\b/i.test(node.value)) report(line, 'note for Claude (<claude>)');
			if (node.type !== 'text' || line === undefined) return;
			// A text node can run over several lines of a paragraph: count to the match.
			/** @param {number} index */
			const lineAt = (index) => line + (node.value.slice(0, index).match(/\n/g)?.length ?? 0);
			for (const match of node.value.matchAll(/\[\s*TODO\b/g)) report(lineAt(match.index), 'TODO marker');
			for (const match of node.value.matchAll(/\[\^([^\]\s]+)\]/g)) {
				report(lineAt(match.index), `footnote [^${match[1]}] has no definition`);
			}
		});
		return [...problems].sort((a, b) => a[1] - b[1]).map(([problem]) => problem);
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
		// Code blocks: frames, labels and the Copy button are built into the HTML at build
		// time. It must come before mdx(). Options in ec.config.mjs.
		expressiveCode(),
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
		// Astro 7.4 made Sätteri the default Markdown processor; it can't run rehype plugins,
		// so posts keep going through the remark/rehype one.
		processor: unified({
			rehypePlugins: [
				// Raw HTML in posts (<figure>, <img>) becomes elements first, so the plugins
				// below see it like the Markdown around it.
				rehypeKeepCodeMeta,
				rehypeRaw,
				[rehypeGithubAlerts, { build: calloutBuild }],
				// Links to other sites open in a new tab, and say so to screen readers.
				// Links within the site, anchors and mailto: stay in the same tab. The hidden
				// text is kept out of search excerpts.
				[rehypeExternalLinks, {
					target: '_blank',
					rel: ['noopener', 'noreferrer'],
					content: { type: 'text', value: ' (opens in a new tab)' },
					contentProperties: { className: ['sr-only'], dataPagefindIgnore: '' },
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