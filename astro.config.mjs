// @ts-check

import mdx from '@astrojs/mdx';
import { unified } from '@astrojs/markdown-remark';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import { rehypeGithubAlerts } from 'rehype-github-alerts';
import { visit } from 'unist-util-visit';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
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

function rehypeTargetBlank() {
	return (tree) => {
		visit(tree, 'element', (node) => {
			if (node.tagName === 'a') {
				const href = node.properties?.href;
				if (typeof href === 'string' && !href.startsWith('#') && !node.properties?.target) {
					node.properties.target = '_blank';
					node.properties.rel = 'noopener noreferrer';
				}
			}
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
	const sizes = new Map();
	const isLocal = (src) => typeof src === 'string' && src.startsWith('/') && !src.startsWith('//');
	const readSize = (src) => {
		const path = src.split(/[?#]/)[0];
		if (path.endsWith('.svg')) return Promise.resolve(null);
		if (!sizes.has(path)) {
			sizes.set(path, sharp(resolve(process.cwd(), 'public', path.slice(1))).metadata()
				.then(({ width, height }) => (width && height ? { width, height } : null))
				.catch(() => null));
		}
		return sizes.get(path);
	};

	const IMG_TAG = /<img\b[^>]*>/gi;
	const SRC_ATTR = /\ssrc\s*=\s*(["'])(.*?)\1/i;
	const hasAttr = (tag, name) => new RegExp(`\\s${name}\\s*=`, 'i').test(tag);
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

	return async (tree) => {
		const jobs = [];
		visit(tree, (node) => {
			if (node.type === 'element' && node.tagName === 'img' && isLocal(node.properties?.src)) {
				const props = node.properties;
				props.loading ??= 'lazy';
				props.decoding ??= 'async';
				if (props.width == null && props.height == null) {
					jobs.push(readSize(props.src).then((size) => size && Object.assign(props, size)));
				}
			} else if (node.type === 'raw' && IMG_TAG.test(node.value)) {
				IMG_TAG.lastIndex = 0;
				const tags = node.value.match(IMG_TAG);
				jobs.push(Promise.all(tags.map(editTag)).then((edited) => {
					let i = 0;
					node.value = node.value.replace(IMG_TAG, () => edited[i++]);
				}));
			}
		});
		await Promise.all(jobs);
	};
}

function fetchAvatarsIntegration() {
    return {
        name: 'fetch-avatars',
        hooks: {
            'astro:config:done': async ({ logger }) => {
                const avatarsDir = resolve(process.cwd(), 'public/avatars');
                await mkdir(avatarsDir, { recursive: true });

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
                        logger.warn(`Failed to fetch image for ${id}: ${e.message}`);
                    }
                };

                const dataDir = resolve(process.cwd(), 'src/data');
                const [authors, software] = await Promise.all([
                    readFile(resolve(dataDir, 'authors.json'), 'utf-8').then(JSON.parse),
                    readFile(resolve(dataDir, 'software.json'), 'utf-8').then(JSON.parse),
                ]);

                await Promise.all([
                    ...authors.map(a => downloadImage(a.id, a.avatar)),
                    ...software.map(s => downloadImage(s.id, s.logo)),
                ]);
            }
        }
    };
}
// https://astro.build/config
export default defineConfig({
	site: 'https://arthurbrugiere.fr',
	base: process.env.BASE_PATH || '/',
	integrations: [
		mdx(),
		sitemap(),
		fetchAvatarsIntegration(),
	],
	markdown: {
		shikiConfig: {
			themes: {
				light: 'github-light',
				dark: 'gruvbox-dark-medium',
			},
		},
		// Astro 7.4 made Sätteri the default Markdown processor; it can't run rehype plugins,
		// so posts keep going through the remark/rehype one.
		processor: unified({
			rehypePlugins: [
				[rehypeGithubAlerts, { build: calloutBuild }],
				rehypeTargetBlank,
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