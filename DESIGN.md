---
name: Arthur Brugière
description: Personal research site and technical notebook. Warm dark page, orange accent, decorative serif titles, hyperlegible body.
colors:
  orange: "#ffab00"
  orange-tint: "#261a00"
  bg: "#1f1f1e"
  surface: "#272726"
  ink: "#ddd4c0"
  muted: "#999185"
  border: "#242424"
  table-border: "#3d3b37"
  table-stripe: "#272625"
  orange-light: "#a15e00"
  orange-tint-light: "#fff3cc"
  bg-light: "#faf8f4"
  surface-light: "#ffffff"
  ink-light: "#1a1a1a"
  muted-light: "#555555"
  border-light: "#eaeaea"
  table-border-light: "#ddd8cd"
  table-stripe-light: "#f3f0e9"
  callout-note: "#7c3aed"
  callout-info: "#2563eb"
  callout-tip: "#0f766e"
  callout-success: "#15803d"
  callout-warning: "#d97706"
  callout-danger: "#dc2626"
typography:
  display:
    fontFamily: "Epical, Georgia, 'Times New Roman', Times, serif"
    fontSize: "2.5rem"
    fontWeight: 400
    lineHeight: 1.2
  headline:
    fontFamily: "Agina, Georgia, 'Times New Roman', Times, serif"
    fontSize: "2.2rem"
    fontWeight: 400
    lineHeight: 1.2
  title:
    fontFamily: "Agina, Georgia, 'Times New Roman', Times, serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.25
  body:
    fontFamily: "Atkinson, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Atkinson, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    fontSize: "0.85rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.05em"
  code:
    fontFamily: "ui-monospace, SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace"
    fontSize: "0.88rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "-0.01em"
rounded:
  button: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "18px"
  pill: "999px"
spacing:
  xs: "0.5rem"
  sm: "1rem"
  md: "1.5rem"
  lg: "2rem"
  xl: "3rem"
components:
  button-primary:
    backgroundColor: "{colors.orange}"
    textColor: "{colors.bg}"
    rounded: "{rounded.button}"
    padding: "0.5rem 1rem"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.orange}"
    rounded: "{rounded.button}"
    padding: "0.5rem 1rem"
  nav-link:
    textColor: "{colors.ink}"
    padding: "0.5em 0.75em"
  nav-link-active:
    textColor: "{colors.orange}"
  tag-pill:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.orange}"
    rounded: "{rounded.pill}"
    padding: "0.2rem 0.6rem"
  project-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "1.75rem"
  callout:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "1rem 1.2rem"
  code-block:
    rounded: "{rounded.xl}"
    padding: "1.2rem 1.35rem"
---

# Design System: Arthur Brugière

## Overview

**Creative North Star: "The Notebook"**

That is what the blog is already called, and it describes the whole site: a working notebook kept by an engineer who works as a researcher. Pages are warm and quiet. A near-black page with cream text is the main theme, and a paper-white page with near-black text is the alternative. Orange is the only accent. It marks links, the active nav item, tags, and the short rule under section titles.

Type does most of the styling. Page and section titles are set in Epical, a decorative display serif with swash capitals. It is used sparingly, as a title-page flourish. Post titles, card titles and in-article headings use Agina, a calmer serif. Everything people read at length is in Atkinson Hyperlegible, because reading comes first. Layouts are a single readable column. The only additions are a sticky table of contents on wide screens and simple grids for cards.

**Dark is the reference theme.** Design and judge in dark first, then check light.

**Key Characteristics:**
- Warm near-black page (dark) or warm paper (light). Never cold blue-grey.
- One orange accent, with a different value per theme so it stays readable.
- Three typefaces with fixed jobs: Epical for page titles, Agina for headings, Atkinson for reading and UI.
- Section titles carry a 2px orange underline.
- Light shadows and rounded corners. Depth stays low.
- Static pages with almost no JavaScript, and motion limited to short hover transitions.

## Colors

A warm neutral page with one orange accent. Every value is a CSS custom property in `src/styles/global.css`. Dark values live under `[data-theme="dark"]` and light values under `:root`.

### Primary
- **Orange** (dark `orange`, light `orange-light`): links, the active nav item and its underline, the rule under section titles, h3 headings, tags, years on project cards, primary buttons, focus outlines, and the dot on code-block labels. The light value is darker so it holds up on paper.
- **Orange tint** (`orange-tint` / `orange-tint-light`): background for inline code, table header rows, copied-state buttons and the external-post badge.

### Neutral
- **Background** (`bg` / `bg-light`): the page.
- **Surface** (`surface` / `surface-light`): cards, the footer, callouts, `<details>`, the dropdown hover state. It sits one step above the page.
- **Ink** (`ink` / `ink-light`): headings and article body text.
- **Muted** (`muted` / `muted-light`): meta lines, descriptions, captions, footer links, and non-article paragraphs (global `p`).
- **Border** (`border` / `border-light`): dividers between list rows, card outlines, the header and footer hairlines.
- **Table border and stripe**: a separate, stronger pair just for tables, because the general border nearly disappears on the dark page.

### Semantic (callouts only)
GitHub-style alerts each get their own colour, as a 4px left border, a tinted background and a small uppercase pill: note (`callout-note`, purple), info and important (`callout-info`, blue), tip (`callout-tip`, teal), success (`callout-success`, green), warning (`callout-warning`, amber), danger and caution (`callout-danger`, red). These colours appear nowhere else.

The pill label has its own colour (`--callout-label` in `BlogPost.astro`), because the border colours are too light or too dark to read as small text on their pill. Border and tint stay on the values above in both themes. Labels, light / dark: note `#6f26dd` / `#a195d2`, info `#104dd4` / `#82a0d8`, tip `#00675f` / `#51aea5`, success `#006a28` / `#75af81`, warning `#9b3e00` / `#d9a074`, danger `#ae0000` / `#d38b82`. The dark labels are deliberately low-saturation so callouts stay sober on the dark page.

### Named Rules
**The One Accent Rule.** Orange is the only brand colour. The callout colours carry meaning, not decoration, and never leave callouts.

**The Theme Pair Rule.** Every colour exists in both themes. A new colour token gets a dark value and a light value, and dark is checked first.

### Contrast (measured 2026-12-02)
All text colours reach WCAG AA (4.5:1) in both themes:
- Ink on background: 11.2:1 in dark, 16.4:1 in light.
- Dark `muted`: 5.3:1 on `bg`, 4.8:1 on `surface`.
- Light `orange-light`: 4.8:1 on `bg-light`, 5.1:1 on white. Paper text on an orange button also reads 4.8:1.
- Callout labels on their pill: 4.6:1 or more in both themes.

## Typography

**Display Font:** Epical Comeback (with Georgia)
**Headline / Title Font:** Agina (with Georgia)
**Body Font:** Atkinson Hyperlegible (with the system sans stack)
**Code Font:** the system monospace stack

**Character:** a decorative serif for page titles, a quiet serif for headings, and a sans built for legibility for everything that has to be read. All fonts are self-hosted and preloaded. Atkinson draws zero with a slash, which shows in every date and number.

### Hierarchy
- **Display** (Epical, 2.5rem, line height 1.2): page titles and the home name. The global `h2` is also Epical at 2rem, inline-block, with a 2px orange underline. That is the section-title look on the home page, listings and project pages.
- **Headline** (Agina, 2.2rem; 1.6rem under 768px): the post title on article pages, centred under the hero image.
- **Title** (Agina, 1.5rem): h3 headings in orange. Post-card titles use Agina at 1.75rem (1.5rem on mobile), and in-article h2s are switched from Epical to Agina.
- **Body** (Atkinson, 18px, line height 1.6): all body text. Article paragraphs are justified with automatic hyphenation. Slash pages cap at 68ch, and paragraphs outside articles are muted.
- **Label** (Atkinson, 0.85rem, weight 500, letter-spacing 0.05em, uppercase): post meta lines, footer column headings, the mobile-menu section header and the table-of-contents title.
- **Code** (system monospace, 0.88rem, line height 1.5): code blocks. Inline code is 0.92em on an orange-tint background.

### Named Rules
**The Epical-Is-Rare Rule.** Epical is only for page titles and section titles. Never use it for post titles, body headings or anything longer than one line, because its swash capitals become hard to read.

**The Reading-Font Rule.** Body text, UI text and anything someone may follow step by step is set in Atkinson. Don't swap it for a more stylish font.

## Layout

- **Container:** the main column is 960px wide (`--max-width`) with 3rem / 1rem padding. Article pages widen to a 1200px flex row: the text column plus a 250px sticky table of contents, shown only at 1200px and up. Below that, the contents collapse into an inline `<details>` block.
- **Spacing:** rem steps of 0.5, 1, 1.5, 2 and 3, written directly in CSS. There are no spacing tokens. Paragraphs get 1.5rem of bottom margin. List rows are separated by 1px borders with 1.5 to 3rem of padding.
- **Grids:** `grid-2` (auto-fit, 300px minimum) and `grid-3` (auto-fit, 200px minimum), each with a 2rem gap. The project grid uses a 320px minimum and a 2.5rem gap.
- **Header:** sticky, 4.5rem tall, 85% opaque background with a 12px backdrop blur, and a hairline gradient at the bottom. The wordmark is on the left, links are centred, and the search and theme buttons are on the right.
- **Footer:** four columns (2fr 1fr 1fr 1fr) on the surface colour. It drops to two columns under 900px and one under 600px.
- **Breakpoints:** 720px (desktop to mobile nav; post rows stack), 768px (smaller article type and padding), 900px and 600px (footer), 1200px (the table of contents appears).
- **Post lists:** text on the left and a 16:9 thumbnail on the right (280px). On mobile the thumbnail moves above the text.

## Elevation & Depth

The surfaces are a hybrid: mostly flat and tonal, with soft shadows on top. Depth comes from the surface colour sitting one step above the page, from hairline borders, and from small shadows on media and cards. Dark mode keeps the same shadow shapes at 0.5 opacity.

### Shadow Vocabulary
- **sm** (`0 1px 3px rgba(0,0,0,0.05)`; dark 0.5): inline images, callouts, blockquotes.
- **md** (`0 4px 6px rgba(0,0,0,0.08)`; dark 0.5): the hero image, post thumbnails, code-block labels.
- **lg** (`0 10px 15px rgba(0,0,0,0.1)`; dark 0.5): project cards on hover, author tooltip, author modal.
- **Code block** (`0 20px 45px rgba(15,23,42,0.14)`; dark `rgba(2,6,23,0.4)`): the one deep shadow, used only on code blocks.
- **Glass:** the header, dropdown and mobile menu use a translucent background with a backdrop blur (12px for the header, 40px for menus).

### Named Rules
**The Code-Floats Rule.** Code blocks are the only element with a deep shadow. They are what readers copy, so they get the most depth.

## Shapes

Rounded corners throughout. The radius grows with the size of the element:
- 4px: buttons.
- 8px (`--radius`): post thumbnails, dropdowns, nav items in the mobile menu.
- 12px: the hero image, inline images, `<details>`, the mobile menu.
- 16px: project cards, callouts, the author modal.
- 18px: code blocks and blockquotes (14px under 768px).
- 999px pills: tags, callout labels, code-block labels and copy buttons, project badges.
- Circles: avatars, icon buttons (search, theme, social), the home portrait (280px with a 6px page-coloured ring).

## Components

### Buttons
- **Shape:** slightly rounded (4px).
- **Primary:** orange background with page-coloured text, weight 600, 0.5rem 1rem padding. Examples: "View Publications", "Return Home".
- **Outline:** transparent with a 1px orange border and orange text, same padding.
- **Icon buttons:** 40px circles with a transparent background. On hover they take the surface colour and the icon turns orange. 44px in the author modal.
- **Text links as actions:** "Read Article →" and "View Blog →" are bold orange text that gains a 2px underline on hover.

### Tags
- **Style:** pills with a surface-coloured background, a 1px border and orange text in weight 600 at 0.85rem, prefixed with `#`. On post cards they appear as uppercase orange text in the meta line instead.
- **Language pill:** an outlined orange pill marks posts that aren't in English.

### Cards / Containers
- **Project card:** 16px radius, surface background, 1px border, 1.75rem padding, 16:9 cover image on top. On hover it lifts 6px, takes the lg shadow, gets an orange border, and the image scales to 1.05.
- **Post row:** no box. Rows are separated by 1px borders, with the title in Agina, an uppercase meta line, a muted description and a "Read Article" link. External posts get a 3px dashed orange left rule and a publisher badge.
- **Team card:** centred, with a 140px circular avatar ringed in orange tint.

### Navigation
- **Desktop:** links in Atkinson, 0.95rem, weight 500, ink colour. Hover turns them orange. The active link is orange with a 2px orange bottom border. The Blog item has a hover dropdown.
- **Mobile (≤720px):** the links collapse into a menu button that opens a floating glass panel (12px radius) with an uppercase muted section header and an indented submenu.
- **Table of contents:** an uppercase serif title, muted links, and the active section marked with an orange 2px left border.

### Callout (signature)
A GitHub-style alert. It has a 1px border tinted with its colour, a 4px left border in its colour, a 16px radius, and a diagonal tint over the surface background. An uppercase pill names the type (NOTE, TIP, WARNING…). Paragraphs inside are left-aligned.

### Code Block (signature)
A Shiki-highlighted block (`github-light` / `gruvbox-dark-medium`) with an 18px radius, the deep code shadow, and two pills sitting across its top edge: a language label with an orange dot on the left, and a "Copy" button on the right. Diff and highlighted lines get translucent green, red or blue backgrounds.

### Blockquote
A surface panel with a 4px orange left border, an 18px radius, and large faint orange quotation marks in the corners.

## Do's and Don'ts

### Do:
- **Do** design in the dark theme first, then check light. Every new colour needs both values.
- **Do** use orange as the single accent: links, the active state, section-title underlines, tags, primary buttons.
- **Do** use Atkinson for anything read or followed, Agina for headings and titles, and Epical only for page and section titles.
- **Do** keep article text in ink, justified and hyphenated, in one readable column.
- **Do** use the existing radius steps (4, 8, 12, 16, 18px, pill) and shadow steps (sm, md, lg).
- **Do** keep pages static and light: no new client-side JavaScript or webfonts without a reason, and images as WebP.
- **Do** check any new text colour against 4.5:1 in both themes before shipping. Small labels on tinted pills count as normal text.

### Don't:
- **Don't** add a second brand colour, or use callout colours outside callouts.
- **Don't** use Epical for post titles, long headings, body text or UI.
- **Don't** use cold blue-greys or pure #000 / #fff page backgrounds. The neutrals are warm.
- **Don't** add heavy shadows. The deep shadow belongs to code blocks only.
- **Don't** add motion beyond short (0.2–0.4s) hover and colour transitions. There is no `prefers-reduced-motion` handling yet, so anything bigger needs it first.
- **Don't** leave template leftovers in new work. Some selectors still use the old blue (`rgba(96,165,250,…)` on the code-label dot and copied state, `rgba(0,51,102,0.08)` as the default callout tint), and `--font-mono` is referenced but never defined.
