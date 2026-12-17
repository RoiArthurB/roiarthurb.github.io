import type { CollectionEntry } from 'astro:content';
import { url } from './paths';

// Matches root-relative src="/…" / href="/…", but not protocol-relative "//host".
const ROOT_RELATIVE_ATTR = /(\s(?:src|href)=")(\/(?!\/)[^"]*)"/g;
// Screen-reader-only text, such as "(opens in a new tab)": feed readers don't hide it.
const SR_ONLY = /<span class="sr-only"[^>]*>[^<]*<\/span>/g;
// What Expressive Code adds for the page around each code block: its script and
// stylesheet, and the Copy button (which holds a second copy of the code). Feed readers
// run no scripts, so they only show the code itself.
const PAGE_ONLY = [
	/<script\b[^>]*>[\s\S]*?<\/script>/g,
	/<link\b[^>]*\brel="stylesheet"[^>]*>/g,
	/<div class="copy">[\s\S]*?<\/button><\/div>/g,
];

const escapeHtml = (value: string) =>
	value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Feed-ready HTML for a post: the HTML Astro already rendered for the page, through the
 * same Markdown plugins (footnotes, callouts, image sizes), so the feed matches the site.
 *
 * Feed readers don't reliably resolve root-relative paths against the site, so
 * every in-content link and image is rewritten to an absolute URL.
 */
export function renderPostHtml(post: CollectionEntry<'blog'>, origin: URL): string {
	return PAGE_ONLY.reduce((html, pattern) => html.replace(pattern, ''), post.rendered?.html ?? '')
		.replace(SR_ONLY, '')
		.replace(
			ROOT_RELATIVE_ATTR,
			(_match, attr: string, path: string) => `${attr}${new URL(url(path), origin).href}"`,
		);
}

/**
 * Feed-ready HTML for any post. External posts have no body, so subscribers get
 * the summary and a link to the real article instead.
 */
export function renderEntryHtml(post: CollectionEntry<'blog'>, origin: URL): string {
	const { url: href, publisher, description } = post.data;
	if (!href) return renderPostHtml(post, origin);
	return `<p>${escapeHtml(description)}</p>\n<p><a href="${escapeHtml(href)}">Read on ${escapeHtml(publisher ?? 'the publisher’s site')} ↗</a></p>`;
}
