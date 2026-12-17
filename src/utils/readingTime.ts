import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

const markdown = unified().use(remarkParse).use(remarkGfm);

/** Words read per minute: a common figure for technical prose. */
const WORDS_PER_MINUTE = 200;

/**
 * Minutes to read a post, from its Markdown. Only the prose counts, inline code
 * included: code blocks are skimmed rather than read, and raw HTML (figures, images)
 * and link addresses are not read at all. At least one minute.
 */
export function readingMinutes(source: string): number {
	let words = 0;
	visit(markdown.parse(source), (node) => {
		if (node.type === 'text' || node.type === 'inlineCode') {
			words += node.value.split(/\s+/).filter(Boolean).length;
		}
	});
	return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}
