import type { APIRoute } from 'astro';
import { atomResponse } from '../utils/atom';
import { getPublishedPosts } from '../utils/posts';

export const GET: APIRoute = async ({ site, request }) =>
	atomResponse({
		posts: await getPublishedPosts(),
		origin: site ?? new URL(request.url),
		path: '/feed.xml',
		idPath: '/',
	});
