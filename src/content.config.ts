import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { isDoi, normalizeDoi } from './utils/doi';
import { plainTitle } from './utils/titleMarkup';

type SchemaContext = { image: () => any };

const blog = defineCollection({
	// Load Markdown and MDX files in the `src/content/blog/` directory.
	loader: glob({ base: './src/content/blog', pattern: '**/*.{md,mdx}' }),
	// Type-check frontmatter using a schema
	schema: ({ image }: SchemaContext) =>
		z.object({
			title: z.string(),
			description: z.string(),
			// Transform string to Date object
			pubDate: z.coerce.date(),
			updatedDate: z.coerce.date().optional(),
			heroImage: image().optional(),
			authors: z.array(z.string()).optional(), // References 'id' in authors.json
			toc: z.boolean().optional(),
			comments: z.boolean().optional(),
			tags: z.array(z.string()).optional(),
			publish: z.boolean().optional(),
			// External posts: frontmatter-only entries pointing to an article published elsewhere.
			url: z.string().url().optional(),
			publisher: z.string().optional(),
			lang: z.string().optional(),
			// Bare DOI or full doi.org URL: always stored as the bare `10.xxxx/…` form.
			doi: z.string()
				.transform(normalizeDoi)
				.refine((doi) => doi === undefined || isDoi(doi), { message: 'Not a valid DOI (expected 10.xxxx/… or https://doi.org/10.xxxx/…)' })
				.optional(),
			archived: z.string().url().optional(),
		}).refine((data) => !data.url || data.publisher, {
			message: 'External posts (with a `url`) need a `publisher`',
			path: ['publisher'],
		})
		// `title` is plain text for meta tags, feeds and citations; `titleMarkup` keeps
		// the frontmatter's Markdown emphasis for the pages that show it in italics.
		.transform((data) => ({ ...data, titleMarkup: data.title, title: plainTitle(data.title) })),
});

const slashes = defineCollection({
	// Low-key "slash pages" (slashpages.net). Source lives here; each renders at the site root.
	loader: glob({ base: './src/content/slashes', pattern: '**/*.{md,mdx}' }),
	schema: z.object({
		title: z.string(),
		description: z.string().optional(),
		lede: z.string().optional(),
		updatedDate: z.coerce.date().optional(),
	}),
});

export const collections = { blog, slashes };
