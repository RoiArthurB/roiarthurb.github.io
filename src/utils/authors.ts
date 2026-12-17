import { SITE_AUTHOR_ID } from '../consts';
import authorsData from '../data/authors.json';
import { asciiKey } from './text';

export type Author = { name: string; orcid?: string; website?: string };

/** An authors.json entry, with its id and every field the author pop-up shows. */
export type AuthorRecord = (typeof authorsData)[number];

/**
 * Looks an author up by id or by full name. Exact matches only, unlike AuthorLink's
 * loose one: a wrong match here would publish someone else's ORCID iD.
 */
export const getAuthor = (idOrName: string): AuthorRecord | undefined => {
	const target = asciiKey(idOrName);
	return (
		authorsData.find((author) => author.id === idOrName) ??
		authorsData.find(
			(author) => asciiKey(author.id) === target || asciiKey(author.name) === target,
		)
	);
};

/**
 * A post's authors, falling back to the site author when none are listed.
 * Authors missing from authors.json are kept, credited by the name as written.
 */
export const getPostAuthors = (idsOrNames: string[] | undefined): Author[] =>
	(idsOrNames && idsOrNames.length > 0 ? idsOrNames : [SITE_AUTHOR_ID]).map(
		(idOrName) => getAuthor(idOrName) ?? { name: idOrName.replace(/[{}]/g, '') },
	);

/** Identifier URI for an author: the ORCID iD when known, so archivers (Rogue Scholar) can link it. */
export const authorUri = (author: Author): string | undefined => author.orcid ?? author.website;
