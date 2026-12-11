/**
 * Post titles may use Markdown emphasis: `Making ADB Wireless more *accessible*`.
 * Pages show it in italics; everything that takes plain text (<title>, meta tags,
 * feeds, citations, social cards) gets the words without the asterisks.
 */
const EMPHASIS = /(?<![\\\w*])\*(?!\s)([^*]+?)(?<!\s)\*(?![\w*])/g;

export const plainTitle = (title: string) => title.replace(EMPHASIS, '$1');

/** The title in runs of plain and emphasised text, in order. */
export const titleParts = (title: string) => {
	const parts: { text: string; em: boolean }[] = [];
	let last = 0;
	for (const match of title.matchAll(EMPHASIS)) {
		if (match.index > last) parts.push({ text: title.slice(last, match.index), em: false });
		parts.push({ text: match[1], em: true });
		last = match.index + match[0].length;
	}
	if (last < title.length) parts.push({ text: title.slice(last), em: false });
	return parts;
};
