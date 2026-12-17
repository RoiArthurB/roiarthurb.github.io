import { type CSL, type CSLName, plugins } from '@citation-js/core';
import '@citation-js/plugin-bibtex';

export interface Author {
	first: string;
	last: string;
}

export interface BibEntry {
	type: string;
	key: string;
	fields: Record<string, string>;
	authors: Author[];
	/** The author list ended with "and others": print "et al." after the names. */
	etAl: boolean;
	/** The entry exactly as written in the .bib file, for showing and copying. */
	raw: string;
}

/** Length of an entry body up to and including its closing brace (the opening one is already consumed). */
function entryBodyLength(body: string): number {
	let depth = 1;
	for (let i = 0; i < body.length; i++) {
		if (body[i] === '{') depth++;
		else if (body[i] === '}' && --depth === 0) return i + 1;
	}
	return body.length;
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The entry exactly as written in the .bib file, found by its type and key. */
function rawEntry(input: string, type: string, key: string): string {
	const start = input.match(new RegExp(`@\\s*${escapeRegExp(type)}\\s*\\{\\s*${escapeRegExp(key)}\\s*,`, 'i'));
	if (start?.index === undefined) return '';
	const open = start.index + start[0].indexOf('{') + 1;
	return input.slice(start.index, open + entryBodyLength(input.slice(open)));
}

/** "van der Berg, Jan" is first "Jan", last "van der Berg"; an organisation is all last name. */
const toAuthor = (name: CSLName): Author => {
	if (name.literal) return { first: '', last: name.literal };
	const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(' ');
	return { first: join(name.given, name['dropping-particle']), last: join(name['non-dropping-particle'], name.family) };
};

/**
 * Reads a .bib file with citation-js, which handles what BibTeX allows: braces at any
 * depth, `@string` abbreviations, `#` concatenation, month macros, `@comment`, and LaTeX
 * accents (`{\\'e}` is "é"). The displayed text fields (title, venue, publisher, keywords)
 * and the author names come decoded; identifiers and links (url, pdf, doi, eprint) keep
 * the file's text, which `linkOf` cleans up.
 */
export function parseBibTeX(input: string): BibEntry[] {
	// The first step resolves `@string`, `#` and months; the second decodes into CSL-JSON
	// (its type declaration says otherwise, but it returns CSL items).
	const parsed = plugins.input.data(input, '@biblatex/text');
	const csl = plugins.input.data(parsed, '@biblatex/entries+list') as unknown as CSL[];
	const decodedByKey = new Map(csl.map((item) => [item['citation-key'], item]));

	return parsed.map(({ type, label: key, properties }) => {
		const decoded = decodedByKey.get(key);
		const fields: Record<string, string> = { title: 'Untitled', year: '0000' };
		for (const [name, value] of Object.entries(properties)) {
			fields[name.toLowerCase()] = String(value).replace(/\s+/g, ' ').trim();
		}
		if (decoded?.title) fields.title = decoded.title;
		for (const name of ['journal', 'booktitle'] as const) {
			if (fields[name] && decoded?.['container-title']) fields[name] = decoded['container-title'];
		}
		for (const name of ['publisher', 'school'] as const) {
			if (fields[name] && decoded?.publisher) fields[name] = decoded.publisher;
		}
		if (decoded?.keyword) fields.keywords = decoded.keyword;

		const authors = (decoded?.author ?? []).map(toAuthor);
		// "and others" in the .bib: print "et al." after the names.
		const etAl = authors.at(-1)?.last.toLowerCase() === 'others' && !authors.at(-1)?.first;
		if (etAl) authors.pop();

		return { type, key, fields, authors, etAl, raw: rawEntry(input, type, key) };
	});
}

/**
 * The year the work was done: biblatex's `origdate` when the entry has one
 * (work from 2020 posted on arXiv in 2026), otherwise `year`.
 */
export function workYear(entry: BibEntry): string | undefined {
	return (entry.fields.origdate ?? entry.fields.year)?.match(/\d{4}/)?.[0];
}

/** Parses a .bib file and returns its entries most-recent first, by the year the work was done. */
export function parsePublications(input: string): BibEntry[] {
	return parseBibTeX(input).sort(
		(a, b) => (parseInt(workYear(b) ?? '') || 0) - (parseInt(workYear(a) ?? '') || 0),
	);
}

/** The arXiv identifier of an entry, from `eprint` or from an "arXiv:…" mention in its venue or note. */
export function arxivId(entry: BibEntry): string | undefined {
	const { eprint, archiveprefix, journal, note, howpublished } = entry.fields;
	if (eprint && (!archiveprefix || /arxiv/i.test(archiveprefix))) return eprint.trim();
	const text = [journal, note, howpublished].filter(Boolean).join(' ');
	return text.match(/arXiv:\s*((?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})(?:v\d+)?)/i)?.[1];
}

/** Where the entry appeared; undefined when the .bib names nowhere. */
export function venueOf(entry: BibEntry): string | undefined {
	const { journal, booktitle, publisher, school } = entry.fields;
	return journal || booktitle || publisher || school || undefined;
}

/** A short label for what kind of publication this is. `override` comes from publication-links.json. */
export function typeLabel(entry: BibEntry, override?: string): string | undefined {
	if (override) return override;
	// A preprint when arXiv is where it appeared; a published paper can keep its arXiv `eprint`.
	const venue = venueOf(entry);
	if (arxivId(entry) && (!venue || /arxiv/i.test(venue))) return 'Preprint';
	return (
		{
			article: 'Journal',
			inproceedings: 'Conference',
			conference: 'Conference',
			phdthesis: 'Ph.D. thesis',
			mastersthesis: 'Thesis',
			book: 'Book',
			incollection: 'Book chapter',
			techreport: 'Report',
		} as Record<string, string>
	)[entry.type.toLowerCase()];
}

const LANGIDS: Record<string, string> = { french: 'fr', english: 'en', german: 'de', spanish: 'es', vietnamese: 'vi' };

/** The entry's language code from its `langid` or `language` field. */
export function langOf(entry: BibEntry): string | undefined {
	const id = (entry.fields.langid || entry.fields.language)?.toLowerCase();
	return id ? (LANGIDS[id] ?? id) : undefined;
}

/** A `url` or `pdf` field as a working link: BibTeX escapes like `\#` and `\%` removed. */
export const linkOf = (value: string | undefined) => value?.replace(/\\([#%&_~$])/g, '$1').trim() || undefined;

export const formatAuthor = (auth: Author) =>
	auth.first ? `${auth.first} ${auth.last}` : auth.last;

/**
 * The entry as a COinS ContextObject (OpenURL 1.0, KEV format), for the `title` of a
 * `<span class="Z3988">`. Reference managers (Zotero, Mendeley) read these spans to
 * import a page's papers. Spaces are encoded as %20, not "+", which every reader accepts.
 */
export function coinsOf(entry: BibEntry): string {
	const f = entry.fields;
	// No-break spaces (`~` in the .bib) become plain ones: a reference manager reads the words.
	const text = (value: string | undefined) => value?.replace(/\u00a0/g, ' ') || undefined;
	const title = text(f.title);
	const kind = entry.type.toLowerCase();

	const pairs: [string, string | undefined][] = [['ctx_ver', 'Z39.88-2004']];
	if (kind === 'article' && f.journal) {
		pairs.push(['rft_val_fmt', 'info:ofi/fmt:kev:mtx:journal'], ['rft.genre', 'article'], ['rft.atitle', title], ['rft.jtitle', text(f.journal)]);
	} else if (kind === 'phdthesis' || kind === 'mastersthesis') {
		pairs.push(['rft_val_fmt', 'info:ofi/fmt:kev:mtx:dissertation'], ['rft.title', title], ['rft.inst', text(f.school)]);
	} else if ((kind === 'inproceedings' || kind === 'conference') && f.booktitle) {
		pairs.push(['rft_val_fmt', 'info:ofi/fmt:kev:mtx:book'], ['rft.genre', 'proceeding'], ['rft.atitle', title], ['rft.btitle', text(f.booktitle)]);
	} else {
		pairs.push(['rft_val_fmt', 'info:ofi/fmt:kev:mtx:book'], ['rft.genre', 'document'], ['rft.btitle', title]);
	}
	for (const author of entry.authors) pairs.push(['rft.au', text(formatAuthor(author))]);
	pairs.push(
		['rft.date', f.year],
		['rft.volume', f.volume],
		['rft.issue', f.number],
		// Page numbers only: some exports hold words here ("en--ligne").
		['rft.pages', /^\d/.test(f.pages ?? '') ? f.pages.replace(/-+/g, '-') : undefined],
		['rft.pub', text(f.publisher)],
		['rft_id', f.doi ? `info:doi/${f.doi}` : undefined],
		['rft_id', linkOf(f.url) ?? (arxivId(entry) ? `https://arxiv.org/abs/${arxivId(entry)}` : undefined)],
	);
	return pairs
		.filter((pair): pair is [string, string] => !!pair[1])
		.map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
		.join('&');
}
