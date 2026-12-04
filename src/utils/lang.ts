/** The language the site itself is written in. */
export const SITE_LANG = 'en';

/**
 * The `lang` to put on a post's title when it is printed inside an English
 * page, so screen readers and hyphenation switch language for it.
 * Undefined when the post is in the site's own language.
 */
export function partLang(lang: string | undefined): string | undefined {
	return lang && lang !== SITE_LANG ? lang : undefined;
}

/** "fr" → "French", in the site's language. Falls back to the code itself. */
export function languageName(lang: string): string {
	try {
		return new Intl.DisplayNames([SITE_LANG], { type: 'language' }).of(lang) ?? lang;
	} catch {
		return lang;
	}
}
