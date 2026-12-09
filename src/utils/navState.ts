// Which nav link is "where you are": the page itself (aria-current="page"),
// or the section a page sits in, like a post under Blog (aria-current="true").
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

const normalizePath = (path: string) => {
	const withoutBase = path.replace(basePath, '') || '/';
	if (withoutBase === '/') return '/';
	return withoutBase.replace(/\/+$/, '') || '/';
};

export function navCurrent(href: string, currentPath: string): 'page' | 'true' | undefined {
	if (/^(https?:|mailto:|tel:)/.test(href)) return undefined;
	const pathname = normalizePath(currentPath);
	const target = normalizePath(href);
	if (target === pathname) return 'page';
	const section = pathname.match(/[^\/]+/g)?.[0];
	return target === '/' + (section || '') ? 'true' : undefined;
}
