export interface Author {
	first: string;
	last: string;
}

export interface BibEntry {
	type: string;
	key: string;
	fields: Record<string, string>;
	authors: Author[];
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

export function parseBibTeX(input: string): BibEntry[] {
	const entries: BibEntry[] = [];
	const rawEntries = input.split(/@(\w+)\s*\{/g).slice(1);

	for (let i = 0; i < rawEntries.length; i += 2) {
		const type = rawEntries[i].trim();
		const rest = rawEntries[i + 1];
		if (!rest) continue;
		// Cut at the entry's own closing brace, so text between entries stays out.
		const body = rest.slice(0, entryBodyLength(rest));
		const raw = `@${type}{${body}`;

		const keyMatch = body.match(/^\s*([^,]+),/);
		const key = keyMatch ? keyMatch[1].trim() : 'unknown';

		const fields: Record<string, string> = { title: 'Untitled', year: '0000' };
		const fieldRegex = /(\w+)\s*=\s*(?:\{((?:[^{}]|{[^{}]*})*)\}|"((?:[^"]|\\")*)"|(\d+))/g;

		let match;
		while ((match = fieldRegex.exec(body)) !== null) {
			const fieldKey = match[1].toLowerCase();
			const val = match[2] || match[3] || match[4] || '';
			fields[fieldKey] = val.replace(/\s+/g, ' ').trim();
		}

		let authors: Author[] = [];
		if (fields.author) {
			authors = fields.author.split(/\s+and\s+/i).map((str) => {
				const parts = str.split(',');
				if (parts.length > 1) {
					return { first: parts[1].trim(), last: parts[0].trim() };
				}
				const names = str.trim().split(' ');
				const last = names.pop() || '';
				const first = names.join(' ');
				return { first, last };
			});
		}

		entries.push({ type, key, fields, authors, raw });
	}

	return entries;
}

/** Parses a .bib file and returns its entries most-recent first. */
export function parsePublications(input: string): BibEntry[] {
	return parseBibTeX(input).sort(
		(a, b) => (parseInt(b.fields.year) || 0) - (parseInt(a.fields.year) || 0),
	);
}

/** The arXiv identifier of an entry, from `eprint` or from an "arXiv:…" mention in its venue or note. */
export function arxivId(entry: BibEntry): string | undefined {
	const { eprint, archiveprefix, journal, note, howpublished } = entry.fields;
	if (eprint && (!archiveprefix || /arxiv/i.test(archiveprefix))) return eprint.trim();
	const text = [journal, note, howpublished].filter(Boolean).join(' ');
	return text.match(/arXiv:\s*((?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})(?:v\d+)?)/i)?.[1];
}

export const formatAuthor = (auth: Author) =>
	auth.first ? `${auth.first} ${auth.last}` : auth.last;
