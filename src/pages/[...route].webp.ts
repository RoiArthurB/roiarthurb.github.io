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
        { params: { route: 'team' }, props: { title: 'Team', subtitle: 'EXPLORE', author: SITE_TITLE } },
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

    const projectPages = (projectsData as any[]).flatMap((project) => {
        const props = {
            title: project.ogLabel ?? project.title,
            subtitle: 'Research Project',
            author: SITE_TITLE,
            icon: 'flask',
            bgImage: project.heroImage ? resolveProjectImage(project.heroImage) : undefined,
            seed: project.id,
        };
        return [
            // 1200px: social preview (og:image)
            { params: { route: `projects/${project.id}` }, props },
            // 640px copy for the /projects cards, about half the bytes
            { params: { route: `projects/${project.id}-${PROJECT_THUMB_WIDTH}` }, props: { ...props, thumbWidth: PROJECT_THUMB_WIDTH } },
        ];
    });

    return [...staticPages, ...blogPages, ...projectPages];
}

export const GET: APIRoute = async ({ props }) => {
    const external = props.externalUrl && await fetchExternalThumbnail(props.externalUrl as string);
    if (external) {
        return new Response(new Uint8Array(external), { headers: { "Content-Type": "image/webp" } });
    }

    const safeTitle = (props.title as string).replace(/&/g, 'and');
    let image = await generateOgImage(safeTitle, props.subtitle as string, {
        tagline: props.tagline as string | undefined,
        author: props.author as string | undefined,
        icon: props.icon as OgOptions['icon'],
        bgImage: props.bgImage as string | undefined,
        seed: props.seed as string | undefined,
    });
    if (props.thumbWidth) {
        image = await sharp(image).resize({ width: props.thumbWidth as number }).webp({ quality: 85 }).toBuffer();
    }
    return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/webp" } });
};
