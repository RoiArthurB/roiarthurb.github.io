import type { CollectionEntry } from 'astro:content';
import { CONTENT_LICENSE, SITE_DESCRIPTION, SITE_TITLE } from '../consts';
import { authorUri, getPostAuthors } from './authors';
import { renderEntryHtml } from './feed';
import { url } from './paths';

const escapeXml = (value: string) =>
	value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');

// Wrap rendered HTML in CDATA, splitting any literal `]]>` a code block might contain.
const cdata = (html: string) => `<![CDATA[${html.replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;

interface AtomFeedOptions {
	posts: CollectionEntry<'blog'>[];
	origin: URL;
	/** Site-root path this feed is served from, e.g. `/feed.xml`. */
	path: string;
	/** Site-root path of the feed's permanent id. Must differ between feeds. */
	idPath: string;
}

/** Renders posts, most recent first, as a full-content Atom feed. */
export function atomResponse({ posts, origin, path, idPath }: AtomFeedOptions): Response {
	const absolute = (path: string) => new URL(url(path), origin).href;

	const entries = posts.map((post) => {
		const link = post.data.url ?? absolute(`/blog/${post.id}/`);
		const published = new Date(post.data.pubDate).toISOString();
		const updated = new Date(post.data.updatedDate ?? post.data.pubDate).toISOString();

		const authorTags = getPostAuthors(post.data.authors).map((author) => {
			const uri = authorUri(author);
			return `\t\t<author><name>${escapeXml(author.name)}</name>${uri ? `<uri>${escapeXml(uri)}</uri>` : ''}</author>`;
		});

		// External posts belong to their publisher, so only local posts carry our licence.
		const licenseTags = post.data.url
			? []
			: [
					`\t\t<link rel="license" type="text/html" href="${escapeXml(CONTENT_LICENSE.url)}" />`,
					`\t\t<rights>${escapeXml(CONTENT_LICENSE.name)}</rights>`,
				];

		const categories = (post.data.tags ?? []).map(
			(tag) => `\t\t<category term="${escapeXml(tag)}" />`,
		);

		return [
			`\t<entry xml:lang="${escapeXml(post.data.lang ?? 'en')}">`,
			`\t\t<id>${escapeXml(link)}</id>`,
			`\t\t<title>${escapeXml(post.data.title)}</title>`,
			`\t\t<link rel="alternate" type="text/html" href="${escapeXml(link)}" />`,
			`\t\t<published>${published}</published>`,
			`\t\t<updated>${updated}</updated>`,
			...authorTags,
			...categories,
			...licenseTags,
			`\t\t<summary type="html">${escapeXml(post.data.description)}</summary>`,
			`\t\t<content type="html">${cdata(renderEntryHtml(post, origin))}</content>`,
			'\t</entry>',
		].join('\n');
	});

	const feedUpdated =
		posts.length > 0
			? new Date(posts[0].data.updatedDate ?? posts[0].data.pubDate).toISOString()
			: new Date().toISOString();

	const feed = [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">',
		`\t<id>${escapeXml(absolute(idPath))}</id>`,
		`\t<title>${escapeXml(SITE_TITLE)}</title>`,
		`\t<subtitle>${escapeXml(SITE_DESCRIPTION)}</subtitle>`,
		`\t<updated>${feedUpdated}</updated>`,
		`\t<link rel="self" type="application/atom+xml" href="${escapeXml(absolute(path))}" />`,
		`\t<link rel="alternate" type="text/html" href="${escapeXml(absolute('/'))}" />`,
		`\t<author><name>${escapeXml(SITE_TITLE)}</name></author>`,
		`\t<rights>Posts are licensed under ${escapeXml(CONTENT_LICENSE.name)} (${escapeXml(CONTENT_LICENSE.url)}) unless noted otherwise.</rights>`,
		...entries,
		'</feed>',
	].join('\n');

	return new Response(feed, {
		headers: {
			'Content-Type': 'application/atom+xml; charset=utf-8',
		},
	});
}
