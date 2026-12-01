/**
 * Reduces any pasted form of a DOI to the bare identifier (`10.1234/abc`):
 * `https://doi.org/…`, `http://dx.doi.org/…`, `doi.org/…`, `doi:…`, with stray
 * whitespace, trailing slash or percent-encoding. Blank input gives `undefined`.
 */
export function normalizeDoi(value: string): string | undefined {
	const trimmed = value.trim();
	const bare = trimmed
		.replace(/^doi:\s*/i, '')
		.replace(/^(?:https?:\/\/)?(?:www\.|dx\.)?doi\.org\//i, '')
		.replace(/\/+$/, '');
	if (bare === '') return undefined;
	// Only prefixes may be percent-encoded by a browser (`10.1234%2Fabc`); leave other `%` alone.
	return bare.replace(/^(10\.\d{4,9})%2F/i, '$1/');
}

export const isDoi = (value: string): boolean => /^10\.\d{4,9}\/\S+$/.test(value);
