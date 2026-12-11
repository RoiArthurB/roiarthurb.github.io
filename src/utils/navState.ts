// Which nav link is "where you are": the page itself (aria-current="page"),
// or the section a page sits in, like a post under Blog (aria-current="true").
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

const normalizePath = (path: string) => {
	const withoutBase = path.replace(basePath, '') || '/';
	if (withoutBase === '/') return '/';
	return withoutBase.replace(/\/+$/, '') || '/';
};

// Pages that belong to another section than their first path segment says.
const SECTION_OF: Record<string, string> = {
	archive: 'blog',
	tags: 'blog',
};

export function navCurrent(href: string, currentPath: string): 'page' | 'true' | undefined {
	if (/^(https?:|mailto:|tel:)/.test(href)) return undefined;
	const pathname = normalizePath(currentPath);
	const target = normalizePath(href);
	if (target === pathname) return 'page';
	// A tag page sits under Tags, and Tags under Blog: both links are "where you are".
	const segment = pathname.match(/[^\/]+/g)?.[0];
	if (!segment) return undefined;
	const sections = [segment, SECTION_OF[segment]].filter(Boolean).map((s) => '/' + s);
	return sections.includes(target) ? 'true' : undefined;
}
