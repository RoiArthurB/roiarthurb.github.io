import { SITE_AUTHOR_ID } from '../consts';
import authorsData from '../data/authors.json';

export type Author = (typeof authorsData)[number] & { orcid?: string; website?: string };

export const getAuthor = (id: string): Author | undefined =>
	authorsData.find((author) => author.id === id);

/** A post's authors, falling back to the site author when none are listed. Unknown ids are dropped. */
export const getPostAuthors = (ids: string[] | undefined): Author[] =>
	(ids && ids.length > 0 ? ids : [SITE_AUTHOR_ID])
		.map(getAuthor)
		.filter((author): author is Author => author !== undefined);

/** Identifier URI for an author: the ORCID iD when known, so archivers (Rogue Scholar) can link it. */
export const authorUri = (author: Author): string | undefined => author.orcid ?? author.website;
