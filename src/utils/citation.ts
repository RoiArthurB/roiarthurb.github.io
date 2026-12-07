import type { Author } from './authors';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const BIBTEX_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

interface CitationInput {
	authors: Author[];
	title: string;
	pubDate: Date;
	/** The blog's name, as APA wants it after the post title. */
	siteName: string;
	/** The DOI link when the post has one, otherwise the post's own address. */
	link: string;
	doi?: string;
}

/**
 * Splits a name as written in authors.json. The last word is taken as the family name,
 * which holds for every author on the site today but not for two-word family names.
 */
const splitName = (name: string) => {
	const words = name.trim().split(/\s+/);
	const family = words.pop() ?? name;
	// "Jean-Pierre" gives "J.-P.", as APA asks.
	const initials = words
		.map((word) => word.split('-').map((part) => `${part.charAt(0).toUpperCase()}.`).join('-'))
		.join(' ');
	return { family, given: words.join(' '), initials };
};

/** "Brugière, A." / "Brugière, A., & Drogoul, A." / "A., B., & C." (APA 7). */
const apaAuthors = (authors: Author[]) => {
	const names = authors.map(({ name }) => {
		const { family, initials } = splitName(name);
		return initials ? `${family}, ${initials}` : family;
	});
	if (names.length < 2) return names[0] ?? '';
	return `${names.slice(0, -1).join(', ')}, & ${names[names.length - 1]}`;
};

/** APA 7 reference for a blog post: the post title stays roman, the blog's name is italic. */
export const apaCitation = ({ authors, title, pubDate, siteName, link }: CitationInput) => {
	const date = `${pubDate.getUTCFullYear()}, ${MONTHS[pubDate.getUTCMonth()]} ${pubDate.getUTCDate()}`;
	// A title that already ends in "?" or "!" takes no extra full stop.
	const titleEnd = /[.?!]$/.test(title) ? '' : '.';
	const lead = `${apaAuthors(authors)} (${date}). ${title}${titleEnd}`;
	return {
		lead,
		siteName,
		link,
		text: `${lead} ${siteName}. ${link}`,
	};
};

// BibTeX treats these as commands or comment starts unless escaped.
const escapeBibtex = (value: string) => value.replace(/([&%$#_])/g, '\\$1');

// Plain ASCII for the citation key: "Brugière" becomes "brugiere".
const keyPart = (value: string) =>
	value
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]/g, '');

/** A @misc entry: plain BibTeX styles and biblatex both accept it. */
export const bibtexCitation = ({ authors, title, pubDate, siteName, link, doi }: CitationInput) => {
	const year = pubDate.getUTCFullYear();
	const firstFamily = splitName(authors[0]?.name ?? siteName).family;
	const firstWord = title.split(/\s+/).map(keyPart).find((word) => word.length > 3) ?? '';
	const key = `${keyPart(firstFamily)}${year}${firstWord}`;

	const fields: [string, string][] = [
		['author', `{${authors.map(({ name }) => {
			const { family, given } = splitName(name);
			return given ? `${family}, ${given}` : family;
		}).join(' and ')}}`],
		// Double braces keep the title's capitals (product names) as written.
		['title', `{{${escapeBibtex(title)}}}`],
		['howpublished', `{\\url{${link}}}`],
		['year', `{${year}}`],
		['month', BIBTEX_MONTHS[pubDate.getUTCMonth()]],
		['url', `{${link}}`],
		...(doi ? ([['doi', `{${doi}}`]] as [string, string][]) : []),
		['note', `{Blog post, ${escapeBibtex(siteName)}}`],
	];
	const width = Math.max(...fields.map(([name]) => name.length));
	const body = fields.map(([name, value]) => `  ${name.padEnd(width)} = ${value}`).join(',\n');
	return `@misc{${key},\n${body}\n}`;
};
