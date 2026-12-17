import { SITE_TITLE } from '../consts';
import type { OgOptions } from './generateOgImage';

/**
 * The pages with a social card of their own, by path ('' is the home page, whose card
 * is /og.webp). Blog posts get theirs from BlogPost; every other page shares /og.webp.
 */
export const SECTION_CARDS: Record<string, { title: string; icon?: OgOptions['icon'] }> = {
	'': { title: SITE_TITLE },
	about: { title: 'About' },
	projects: { title: 'Projects', icon: 'flask' },
	publications: { title: 'Publications', icon: 'book' },
	software: { title: 'Software', icon: 'code' },
	team: { title: 'People I work with' },
	blog: { title: 'Blog', icon: 'book' },
};

/** The card's address for a section path, or undefined when the page has none of its own. */
export const sectionCard = (path: string) => (path in SECTION_CARDS ? `/${path || 'og'}.webp` : undefined);
