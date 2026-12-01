import type { APIRoute } from 'astro';
import { atomResponse } from '../utils/atom';
import { getPublishedPosts } from '../utils/posts';

/**
 * Feed harvested by Rogue Scholar (https://rogue-scholar.org) to archive posts and mint DOIs.
 *
 * Own posts only: external ones belong to their publisher and may already have a DOI.
 * Deliberately not linked or advertised anywhere, so readers only discover /feed.xml.
 */
export const GET: APIRoute = async ({ site, request }) =>
	atomResponse({
		posts: (await getPublishedPosts()).filter((post) => !post.data.url),
		origin: site ?? new URL(request.url),
		path: '/rogue-scholar.xml',
		idPath: '/rogue-scholar.xml',
	});
