import type { APIRoute } from "astro";
import { resolve } from "node:path";
import { getCollection } from "astro:content";
import sharp from "sharp";
import { generateOgImage, type OgOptions } from "../utils/generateOgImage";
import { fetchExternalThumbnail } from "../utils/externalThumbnail";
import { SITE_TITLE, SITE_DESCRIPTION, PROJECT_THUMB_WIDTH } from "../consts";
import projectsData from "../data/projects.json";

function resolveProjectImage(imagePath: string): string {
    if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) return imagePath;
    return resolve(process.cwd(), imagePath.replace(/^\//, ''));
}

function resolveBlogHeroImage(src: string): string | undefined {
    if (src.startsWith('/@fs/')) return src.slice(4);
    if (src.startsWith('/')) return resolve(process.cwd(), src.slice(1));
    return undefined;
}

export async function getStaticPaths() {
    const posts = await getCollection('blog');

    // Base static pages
    const staticPages = [
        { params: { route: 'og' }, props: { title: SITE_TITLE, subtitle: 'EXPLORE', author: SITE_TITLE } },
        { params: { route: 'about' }, props: { title: 'About', subtitle: 'EXPLORE', author: SITE_TITLE } },
        { params: { route: 'projects' }, props: { title: 'Projects', subtitle: 'EXPLORE', author: SITE_TITLE, icon: 'flask' } },
        { params: { route: 'publications' }, props: { title: 'Publications', subtitle: 'EXPLORE', author: SITE_TITLE, icon: 'book' } },
        { params: { route: 'software' }, props: { title: 'Software', subtitle: 'EXPLORE', author: SITE_TITLE, icon: 'code' } },
        { params: { route: 'team' }, props: { title: 'People I work with', subtitle: 'EXPLORE', author: SITE_TITLE } },
        { params: { route: 'blog' }, props: { title: 'Blog', subtitle: 'EXPLORE', author: SITE_TITLE, icon: 'book' } },
    ];

    // Dynamic blog posts
    const blogPages = posts.map((post) => ({
        params: { route: `blog/${post.id}` },
        props: {
            title: post.data.title,
            subtitle: 'Blog Post',
            author: SITE_TITLE,
            icon: 'book',
            bgImage: post.data.heroImage ? resolveBlogHeroImage(post.data.heroImage.src) : undefined,
            seed: post.id,
            // External posts without their own hero borrow the remote article's image.
            externalUrl: post.data.heroImage ? undefined : post.data.url,
        },
    }));

    // Projects have no page of their own: this image is only the /projects card thumbnail,
    // so it carries the project's name alone, without the social card's badge, byline and icon.
    const projectPages = (projectsData as any[]).map((project) => ({
        params: { route: `projects/${project.id}` },
        props: {
            title: project.ogLabel ?? project.title,
            subtitle: '',
            bgImage: project.heroImage ? resolveProjectImage(project.heroImage) : undefined,
            seed: project.id,
            thumbWidth: PROJECT_THUMB_WIDTH,
            // An empty label means the image carries the name (a logo); if that image
            // can't be read, the thumbnail shows the title instead of no name at all.
            fallbackTitle: project.title,
        },
    }));

    return [...staticPages, ...blogPages, ...projectPages];
}

export const GET: APIRoute = async ({ props }) => {
    const external = props.externalUrl && await fetchExternalThumbnail(props.externalUrl as string);
    if (external) {
        return new Response(new Uint8Array(external), { headers: { "Content-Type": "image/webp" } });
    }

    const safeTitle = (props.title as string).replace(/&/g, 'and');
    let image = await generateOgImage(safeTitle, props.subtitle as string, {
        author: props.author as string | undefined,
        icon: props.icon as OgOptions['icon'],
        bgImage: props.bgImage as string | undefined,
        seed: props.seed as string | undefined,
        fallbackTitle: (props.fallbackTitle as string | undefined)?.replace(/&/g, 'and'),
    });
    if (props.thumbWidth) {
        image = await sharp(image).resize({ width: props.thumbWidth as number }).webp({ quality: 85 }).toBuffer();
    }
    return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/webp" } });
};
