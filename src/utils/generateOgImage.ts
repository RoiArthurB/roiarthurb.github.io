import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import satori from 'satori';
import { html } from 'satori-html';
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

const iconPaths: Record<string, string> = {
    book:   '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path>',
    folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>',
    code:   '<polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline>',
    flask:  '<path d="M10 2v8L4.35 19.1a2 2 0 0 0 1.7 2.9h11.9a2 2 0 0 0 1.7-2.9L14 10V2"></path><line x1="8.5" y1="2" x2="15.5" y2="2"></line><line x1="7" y1="14.5" x2="17" y2="14.5"></line>',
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

    const baseFontSize = options.fontSize || (title.length > 40 ? 64 : 84);
    const titleStyle = `font-size: ${baseFontSize}px; flex-wrap: wrap; text-align: center; justify-content: center;`;

    const badgeHtml = subtitle ? `
        <div style="display: flex; justify-content: flex-start; align-items: flex-start; width: 100%;">
            <div style="display: flex; align-items: center; padding: 12px 24px; background-color: rgba(255, 255, 255, 0.1); border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.2);">
                <span style="color: #faf8f4; font-size: 24px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em;">
                    ${subtitle}
                </span>
            </div>
        </div>
    ` : '';

    // Site colours: paper (#faf8f4) for the title and badge, dark-theme ink
    // (#ddd4c0) for the name, the dark page colour (#1f1f1e) for the icon stroke.
    const footerHtml = (options.author || options.icon) ? `
        <div style="display: flex; justify-content: space-between; align-items: flex-end; width: 100%;">
            <div style="display: flex; flex-direction: column; gap: 8px;">
                ${options.author ? `<span style="color: #ddd4c0; font-size: 32px; font-weight: 700;">${options.author}</span>` : ''}
            </div>
            ${options.icon ? `
                <div style="display: flex; align-items: center; justify-content: center; width: 80px; height: 80px; background-color: #faf8f4; border-radius: 20px; box-shadow: 0 10px 25px rgba(0,0,0,0.2);">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#1f1f1e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        ${iconPaths[options.icon]}
                    </svg>
                </div>
            ` : ''}
        </div>
    ` : '';

    // With no badge and no footer (the /projects thumbnails) the title sits in the middle.
    // Satori 0.64 follows CSS: padding adds to width/height unless the box is border-box,
    // and absolutely positioned layers paint over in-flow content. `position: relative`
    // on the text layer keeps it above the blobs and photo overlay drawn before it.
    const markup = html(`
        <div style="background-color: ${palette.base}; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; position: relative; font-family: 'Atkinson', 'Noto Sans Vietnamese';">

            ${bgDataUri ? `<img src="${bgDataUri}" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover;" />` : ''}
            ${bgDataUri 
            ? 
                // The dark layer keeps the white title readable on a photo. With no title
                // (a project logo that carries its own name) it would only dim the logo.
                (title ? `<div style="display: flex; position: absolute; top: 0; left: 0; width: 100%; height: 100%; background-color: ${palette.overlay};"></div>` : '')
            :
                palette.blobs.map((blob) =>
                    `<div style="display: flex; position: absolute; ${blob.position} width: ${blob.size}px; height: ${blob.size}px; background-image: ${blob.gradient}; border-radius: 50%;"></div>`
                ).join('')
            }

            <div style="display: flex; flex-direction: column; justify-content: ${badgeHtml || footerHtml ? 'space-between' : 'center'}; padding: 80px; width: 100%; height: 100%; box-sizing: border-box; position: relative;">
                ${badgeHtml}

                <div style="display: flex; flex-direction: column; gap: 24px; margin-bottom: ${badgeHtml || footerHtml ? 20 : 0}px; align-items: center;">
                    <div style="display: flex; color: #faf8f4; ${titleStyle} font-weight: 700; line-height: 1.1; margin: 0; max-width: 960px; text-wrap: balance;">
                        ${title}
                    </div>
                </div>

                ${footerHtml}
            </div>
        </div>
    `);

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
