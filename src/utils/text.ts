/** Accents removed: "Brugière" becomes "Brugiere", "Cư" becomes "Cu". */
export const stripAccents = (value: string) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');

/** Text made safe inside HTML or XML, in text and in double-quoted attributes. */
export const escapeMarkup = (value: string) =>
	value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Lowercase ASCII letters and digits only, for comparing names and building keys:
 * "Léo Biré" and "leo-bire" both give "leobire".
 */
export const asciiKey = (value: string) => stripAccents(value).toLowerCase().replace(/[^a-z0-9]/g, '');

/** A value as JSON for a <script type="application/ld+json">: a `</script>` in a string can't close the tag early. */
export const jsonForScript = (value: unknown) => JSON.stringify(value).replaceAll('<', '\\u003c');
