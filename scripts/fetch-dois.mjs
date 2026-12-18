// Looks up the DOI Rogue Scholar minted for each published post and writes it to its frontmatter.
// Usage: npm run doi [-- --dry-run]
//
// Posts that already have a `doi` are never touched, nor are drafts and external posts.
import { glob, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { slug } from 'github-slugger';
import { parse as parseYaml } from 'yaml';
import { isDoi, normalizeDoi } from '../src/utils/doi.ts';

const ROOT = join(import.meta.dirname, '..');
const { values: options } = parseArgs({
	options: {
		'dry-run': { type: 'boolean', default: false },
		// Overridable so the script can be tried against other content or a stub server.
		content: { type: 'string', default: join(ROOT, 'src/content/blog') },
		site: { type: 'string' },
		api: { type: 'string', default: 'https://rogue-scholar.org/api/records' },
	},
});
const { default: astroConfig } = await import('../astro.config.mjs');
const base = (astroConfig.base ?? '').replace(/^\/|\/$/g, '');
const site = new URL(options.site ?? astroConfig.site);

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?=\r?\n|$)/;

/** The post's id as Astro's glob loader makes it: its `slug`, else its path, each folder slugified. */
const postId = (file, data) =>
	data.slug
		? String(data.slug)
		: file.replace(/\.mdx?$/, '').split(/[\\/]/).map((segment) => slug(segment)).join('/').replace(/\/index$/, '');

const bareUrl = (value) => String(value).replace(/^https?:\/\//, '').replace(/\/+$/, '');

/** The post's DOI, or undefined while Rogue Scholar hasn't registered it. */
async function lookUp(postUrl) {
	// Rogue Scholar may store the URL with or without its trailing slash.
	const q = [postUrl, postUrl.replace(/\/+$/, '')]
		.map((value) => `metadata.identifiers.identifier:"${value}"`)
		.join(' OR ');
	const response = await fetch(`${options.api}?${new URLSearchParams({ q })}`, {
		headers: { Accept: 'application/json' },
		signal: AbortSignal.timeout(30_000),
	});
	if (!response.ok) throw new Error(`Rogue Scholar answered HTTP ${response.status}`);

	// Only trust records whose URL is exactly this post's, whatever the search returned.
	const records = (await response.json()).hits.hits.filter((record) =>
		(record.metadata?.identifiers ?? []).some(
			({ identifier }) => bareUrl(identifier) === bareUrl(postUrl),
		),
	);
	// `links.doi` is the DOI of this version of the post; `links.parent_doi` covers all versions.
	const dois = [...new Set(records.map((record) => normalizeDoi(record.links?.doi ?? '')))];
	if (dois.length === 0) return undefined;
	if (dois.length > 1) throw new Error(`several DOIs, add one by hand: ${dois.join(', ')}`);
	if (!dois[0] || !isDoi(dois[0])) throw new Error(`unexpected DOI in the record: ${dois[0]}`);
	return dois[0];
}

const counts = { added: 0, pending: 0, failed: 0 };
const files = (await Array.fromAsync(glob('**/*.{md,mdx}', { cwd: options.content }))).sort();

for (const file of files) {
	const path = join(options.content, file);
	const source = await readFile(path, 'utf8');
	const frontmatter = source.match(FRONTMATTER)?.[1];
	if (frontmatter === undefined) continue;
	let data;
	try {
		data = parseYaml(frontmatter) ?? {};
	} catch (error) {
		counts.failed++;
		console.error(`✗  ${file}: unreadable frontmatter: ${error.message}`);
		continue;
	}
	if (data.publish !== true || data.url || data.doi) continue;

	const id = postId(file, data);
	const postUrl = new URL(`/${[base, 'blog', id].filter(Boolean).join('/')}/`, site).href;
	try {
		const doi = await lookUp(postUrl);
		if (!doi) {
			counts.pending++;
			console.log(`…  ${file}: no DOI yet`);
			continue;
		}
		if (!options['dry-run']) {
			// One line written by hand: re-serialising the YAML could reflow the other fields.
			const eol = source.includes('\r\n') ? '\r\n' : '\n';
			const line = `doi: "${doi}"`;
			const updated = /^doi:/m.test(frontmatter)
				? frontmatter.replace(/^doi:[^\r\n]*/m, () => line)
				: `${frontmatter}${eol}${line}`;
			await writeFile(path, source.replace(frontmatter, () => updated));
		}
		counts.added++;
		console.log(`✓  ${file}: ${doi}`);
	} catch (error) {
		counts.failed++;
		console.error(`✗  ${file}: ${error.message}`);
	}
}

console.log(
	`\n${counts.added} ${options['dry-run'] ? 'found (dry run, nothing written)' : 'added'}, ` +
		`${counts.pending} without a DOI yet, ${counts.failed} failed`,
);
if (counts.failed > 0) process.exitCode = 1;
