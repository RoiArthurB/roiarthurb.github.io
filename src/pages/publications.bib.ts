import type { APIRoute } from 'astro';
import bibFileRaw from '../data/publications.bib?raw';

/** The whole bibliography, for the "Download all (.bib)" link on the publications page. */
export const GET: APIRoute = () =>
	new Response(bibFileRaw, { headers: { 'Content-Type': 'application/x-bibtex; charset=utf-8' } });
