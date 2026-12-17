import type { APIRoute } from "astro";
import { resolve } from "node:path";
import { getCollection } from "astro:content";
import sharp from "sharp";
import { generateOgImage, type OgOptions } from "../utils/generateOgImage";
import { fetchExternalThumbnail } from "../utils/externalThumbnail";
import { SITE_TITLE, PROJECT_THUMB_WIDTH } from "../consts";
import { SECTION_CARDS } from "../utils/ogCards";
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

/** What a card shows: generateOgImage's options, plus where a thumbnail comes from. */
type CardProps = OgOptions & {
    title: string;
    subtitle: string;
    /** An external post: use the remote article's own image when it has one. */
    externalUrl?: string;
    /** Shrunk to this width (the /projects thumbnails). */
    thumbWidth?: number;
};

export async function getStaticPaths() {
    const posts = await getCollection('blog');

    const sectionCards = Object.entries(SECTION_CARDS).map(([path, { title, icon }]) => ({
        params: { route: path || 'og' },
        props: { title, subtitle: 'EXPLORE', author: SITE_TITLE, icon } satisfies CardProps,
    }));

    const postCards = posts.map((post) => ({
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
        } satisfies CardProps,
    }));

    // Projects have no page of their own: this image is only the /projects card thumbnail,
    // so it carries the project's name alone, without the social card's badge, byline and icon.
    const projectCards = projectsData.map((project) => ({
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
        } satisfies CardProps,
    }));

    return [...sectionCards, ...postCards, ...projectCards];
}

const webp = (data: Uint8Array) => new Response(new Uint8Array(data), { headers: { "Content-Type": "image/webp" } });

export const GET: APIRoute<CardProps> = async ({ props }) => {
    const { title, subtitle, externalUrl, thumbWidth, ...options } = props;
    const external = externalUrl && await fetchExternalThumbnail(externalUrl);
    if (external) return webp(external);

    const image = await generateOgImage(title, subtitle, options);
    return webp(thumbWidth ? await sharp(image).resize({ width: thumbWidth }).webp({ quality: 85 }).toBuffer() : image);
};
