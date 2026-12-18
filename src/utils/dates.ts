/**
 * A date as text. Post dates are calendar days, stored as midnight UTC, so they are read
 * in UTC: the day and month stay the ones written, whatever the build machine's time zone.
 * English by default; a post's `lang` gives its own wording ("30 nov. 2026").
 */
export const formatDate = (date: Date, options: Intl.DateTimeFormatOptions, lang = 'en-US') =>
	date.toLocaleDateString(lang, { ...options, timeZone: 'UTC' });
