import type { CollectionEntry } from 'astro:content';
import type { Root } from 'hast';
import { fromHtml } from 'hast-util-from-html';
import { selectAll } from 'hast-util-select';
import { toHtml } from 'hast-util-to-html';
import { SKIP, visit } from 'unist-util-visit';
import { url } from './paths';
import { escapeMarkup } from './text';

// What feed readers should not get:
// - what Expressive Code adds for the page around each code block: its script and
//   stylesheet, and the Copy button (which holds a second copy of the code). Feed readers
//   run no scripts, so they only show the code itself;
// - screen-reader-only text, such as "(opens in a new tab)": feed readers don't hide it.
const PAGE_ONLY = 'script, link[rel~="stylesheet"], .expressive-code .copy, span.sr-only';

// Root-relative, but not protocol-relative ("//host").
const isRootRelative = (value: unknown): value is string =>
	typeof value === 'string' && value.startsWith('/') && !value.startsWith('//');

/**
 * Feed-ready HTML for a post: the HTML Astro already rendered for the page, through the
 * same Markdown plugins (footnotes, callouts, image sizes), so the feed matches the site.
 *
 * Feed readers don't reliably resolve root-relative paths against the site, so
 * every in-content link and image is rewritten to an absolute URL.
 */
export function renderPostHtml(post: CollectionEntry<'blog'>, origin: URL): string {
	const tree: Root = fromHtml(post.rendered?.html ?? '', { fragment: true });
	const pageOnly = new Set(selectAll(PAGE_ONLY, tree));
	visit(tree, 'element', (node, index, parent) => {
		if (!pageOnly.has(node) || !parent || index === undefined) return;
		parent.children.splice(index, 1);
		return [SKIP, index];
	});
	for (const node of selectAll('[src], [href]', tree)) {
		for (const name of ['src', 'href'] as const) {
			const value = node.properties[name];
			if (isRootRelative(value)) node.properties[name] = new URL(url(value), origin).href;
		}
	}
	return toHtml(tree);
}

/**
 * Feed-ready HTML for any post. External posts have no body, so subscribers get
 * the summary and a link to the real article instead.
 */
export function renderEntryHtml(post: CollectionEntry<'blog'>, origin: URL): string {
	const { url: href, publisher, description } = post.data;
	if (!href) return renderPostHtml(post, origin);
	return `<p>${escapeMarkup(description)}</p>\n<p><a href="${escapeMarkup(href)}">Read on ${escapeMarkup(publisher ?? 'the publisher’s site')} ↗</a></p>`;
}
