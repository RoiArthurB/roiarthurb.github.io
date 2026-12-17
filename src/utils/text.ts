/** Accents removed: "Brugière" becomes "Brugiere", "Cư" becomes "Cu". */
export const stripAccents = (value: string) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');

/**
 * Lowercase ASCII letters and digits only, for comparing names and building keys:
 * "Léo Biré" and "leo-bire" both give "leobire".
 */
export const asciiKey = (value: string) => stripAccents(value).toLowerCase().replace(/[^a-z0-9]/g, '');
