// @pagefind/default-ui ships no type declarations; this covers the one class Search.astro uses.
declare module '@pagefind/default-ui' {
    export class PagefindUI {
        constructor(options: Record<string, unknown>);
    }
}
