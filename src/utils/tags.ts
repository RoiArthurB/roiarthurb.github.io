import { url } from './paths';
import { stripAccents } from './text';

/**
 * A tag's URL segment: lowercase ASCII words joined by hyphens, so `/tags/meta-quest`
 * and `/tags/llm` work however the tag is written ("Meta Quest", "LLM"). The page
 * itself keeps the tag's own case.
 */
export const tagSlug = (tag: string) =>
	stripAccents(tag)
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');

export const tagHref = (tag: string) => url(`/tags/${tagSlug(tag)}`);
