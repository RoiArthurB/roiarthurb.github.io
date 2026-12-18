import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { ogPalette } from './ogPalette';

// Build-time only: Satori rasterises OG cards on the server, so these fonts live
// outside `public/` to keep them out of the published output.
async function loadLocalFont(filename: string, folder = 'atkinson') {
    const buf = await readFile(resolve(process.cwd(), 'src/assets/fonts', folder, filename));
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

export interface OgOptions {
    author?: string;    // primary footer line  — hidden if absent
    icon?: 'book' | 'folder' | 'code' | 'flask';  // bottom-right icon — hidden if absent
    fontSize?: number;  // title font size override — if absent keeps 84px + overflow:hidden + max-height
    bgImage?: string;   // absolute path to a background image — falls back to dark CSS background if absent or unreadable
    seed?: string;      // hashes to a per-entry hue — if absent keeps the site's amber palette
    fallbackTitle?: string; // shown instead of an empty title when bgImage can't be read
}

async function encodeImageAsDataUri(source: string): Promise<string | null> {
    try {
        if (source.startsWith('http://') || source.startsWith('https://')) {
            const res = await fetch(source);
            if (!res.ok) return null;
            const buf = Buffer.from(await res.arrayBuffer());
            const mime = (res.headers.get('content-type') ?? 'image/jpeg').split(';')[0].trim();
            return `data:${mime};base64,${buf.toString('base64')}`;
        }
        const resolved = resolve(source);
        if (!resolved.startsWith(process.cwd() + '/')) {
            return null;
        }
        const data = await readFile(resolved);
        const ext = source.split('.').pop()?.toLowerCase() ?? 'jpg';
        const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
        return `data:${mime};base64,${data.toString('base64')}`;
    } catch {
        return null;
    }
}

/**
 * An element as Satori takes it, the shape React elements have. Building the card from
 * these, rather than from an HTML string, means a title is only ever text: an `&` or a
 * `<` in it prints as written instead of being read as markup.
 */
type Style = Record<string, string | number>;
type Child = OgElement | string | false | null | undefined;
interface OgElement {
    type: string;
    props: Record<string, unknown> & { style?: Style; children: (OgElement | string)[] };
}

const h = (type: string, props: Record<string, unknown>, ...children: Child[]): OgElement => ({
    type,
    props: { ...props, children: children.filter((child): child is OgElement | string => !!child) },
});

/** A full-size layer drawn behind the text. */
const layer: Style = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' };

const iconShapes: Record<NonNullable<OgOptions['icon']>, OgElement[]> = {
    book: [
        h('path', { d: 'M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z' }),
        h('path', { d: 'M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z' }),
    ],
    folder: [h('path', { d: 'M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z' })],
    code: [h('polyline', { points: '16 18 22 12 16 6' }), h('polyline', { points: '8 6 2 12 8 18' })],
    flask: [
        h('path', { d: 'M10 2v8L4.35 19.1a2 2 0 0 0 1.7 2.9h11.9a2 2 0 0 0 1.7-2.9L14 10V2' }),
        h('line', { x1: '8.5', y1: '2', x2: '15.5', y2: '2' }),
        h('line', { x1: '7', y1: '14.5', x2: '17', y2: '14.5' }),
    ],
};

export async function generateOgImage(title: string, subtitle: string, options: OgOptions = {}) {
    // Atkinson Hyperlegible, the site's body font. Satori reads woff but not the
    // woff2 served to browsers, hence these build-only copies.
    const fontDataRegular = await loadLocalFont('atkinson-regular.woff');
    const fontDataBold = await loadLocalFont('atkinson-bold.woff');
    // Atkinson has no Vietnamese letters: Noto Sans Bold, cut down to just those
    // letters (OFL, see src/assets/fonts/noto-sans/OFL.txt), draws them instead of empty boxes.
    const fontDataVietnamese = await loadLocalFont('noto-sans-bold-vietnamese.woff', 'noto-sans');
    const bgDataUri = options.bgImage ? await encodeImageAsDataUri(options.bgImage) : null;
    if (options.bgImage && !bgDataUri) {
        console.warn(`[og] could not read background image ${options.bgImage}`);
        if (!title && options.fallbackTitle) title = options.fallbackTitle;
    }
    const palette = ogPalette(options.seed);

    const badge = subtitle && h('div', { style: { display: 'flex', justifyContent: 'flex-start', alignItems: 'flex-start', width: '100%' } },
        h('div', { style: { display: 'flex', alignItems: 'center', padding: '12px 24px', backgroundColor: 'rgba(255, 255, 255, 0.1)', borderRadius: 999, border: '1px solid rgba(255, 255, 255, 0.2)' } },
            h('span', { style: { color: '#faf8f4', fontSize: 24, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' } }, subtitle),
        ),
    );

    // Site colours: paper (#faf8f4) for the title and badge, dark-theme ink
    // (#ddd4c0) for the name, the dark page colour (#1f1f1e) for the icon stroke.
    const footer = (options.author || options.icon) && h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', width: '100%' } },
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
            options.author && h('span', { style: { color: '#ddd4c0', fontSize: 32, fontWeight: 700 } }, options.author),
        ),
        options.icon && h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 80, height: 80, backgroundColor: '#faf8f4', borderRadius: 20, boxShadow: '0 10px 25px rgba(0,0,0,0.2)' } },
            h('svg', { width: 40, height: 40, viewBox: '0 0 24 24', fill: 'none', stroke: '#1f1f1e', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
                ...iconShapes[options.icon],
            ),
        ),
    );
    const framed = !!(badge || footer);

    // With no badge and no footer (the /projects thumbnails) the title sits in the middle.
    // Satori 0.64 follows CSS: padding adds to width/height unless the box is border-box,
    // and absolutely positioned layers paint over in-flow content. `position: relative`
    // on the text layer keeps it above the blobs and photo overlay drawn before it.
    const markup = h('div', { style: { backgroundColor: palette.base, width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', fontFamily: "'Atkinson', 'Noto Sans Vietnamese'" } },
        ...(bgDataUri
            ? [
                h('img', { src: bgDataUri, style: { ...layer, objectFit: 'cover' } }),
                // The dark layer keeps the white title readable on a photo. With no title
                // (a project logo that carries its own name) it would only dim the logo.
                title && h('div', { style: { ...layer, display: 'flex', backgroundColor: palette.overlay } }),
            ]
            : palette.blobs.map((blob) =>
                h('div', { style: { display: 'flex', position: 'absolute', ...blob.position, width: blob.size, height: blob.size, backgroundImage: blob.gradient, borderRadius: '50%' } }),
            )),
        h('div', { style: { display: 'flex', flexDirection: 'column', justifyContent: framed ? 'space-between' : 'center', padding: 80, width: '100%', height: '100%', boxSizing: 'border-box', position: 'relative' } },
            badge,
            h('div', { style: { display: 'flex', flexDirection: 'column', gap: 24, marginBottom: framed ? 20 : 0, alignItems: 'center' } },
                h('div', { style: { display: 'flex', color: '#faf8f4', fontSize: options.fontSize || (title.length > 40 ? 64 : 84), flexWrap: 'wrap', textAlign: 'center', justifyContent: 'center', fontWeight: 700, lineHeight: 1.1, margin: 0, maxWidth: 960, textWrap: 'balance' } },
                    title,
                ),
            ),
            footer,
        ),
    );

    const svg = await satori(markup, {
        width: 1200,
        height: 630,
        fonts: [
            { name: "Atkinson", data: fontDataRegular, weight: 400, style: "normal" },
            { name: "Atkinson", data: fontDataBold, weight: 700, style: "normal" },
            { name: "Noto Sans Vietnamese", data: fontDataVietnamese, weight: 700, style: "normal" },
        ],
    });

    const resvg = new Resvg(svg);
    const pngData = resvg.render();
    const compressed = await sharp(pngData.asPng())
        .webp({ quality: 85 })
        .toBuffer();
    return new Uint8Array(compressed);
}
