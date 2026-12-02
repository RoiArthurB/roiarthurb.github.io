# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, with equal weight. Neither one should push the other off the site.

- **People looking at Arthur's research work.** These are research peers, collaborators, funders and employers. They use the site as a web CV, where all of his work is in one place: publications, research projects, software, the people he works with, his CV and his ORCID, Scholar and GitHub links. They want to see quickly what he works on, with whom, and what he has published.
- **Technical readers.** They land on one blog post from a search engine, an Atom/RSS feed or Rogue Scholar, usually to solve a concrete problem. The topics are self-hosting, Linux, networking, local AI on modest hardware, and research tooling. They want the working fix or the measured result, and some will cite the post.

## Product Purpose

arthurbrugiere.fr is the personal site of Arthur Brugière, a research and software engineer at ACROSS Lab in Hanoi (IRD). It brings two things together:

1. **A web CV**: the full record of his research work.
2. **A technical blog** about that work, written as a lab notebook.

The site works when:

- A technical reader gets the answer quickly and can cite the post (DOI, licence, author metadata).
- Someone looking at his research can find the whole record without hunting for it.

## Positioning

**A citable lab notebook.** The blog posts are hands-on technical write-ups from an engineer who works as a researcher. Rogue Scholar archives them under CC BY 4.0 and gives each one a DOI, so they are treated as citable scholarly output, not throwaway blog posts. The academic record sits right next to them. A generic academic portfolio does not combine a full research record with DOI-minted engineering notes like this.

## Operating Context

- Content is written in Markdown/MDX:
  - posts in `src/content/blog/YYYY/MM/`
  - slash pages in `src/content/slashes/`
  - the research record in `src/data/`: `publications.bib`, `projects.json`, `software.json`, `authors.json`
- Rogue Scholar harvests `/rogue-scholar.xml`, which lists only Arthur's own posts. The full Atom feed is `/feed.xml`, and a legacy RSS feed is still served at `/rss.xml`.
- `npm run doi` writes the DOIs Rogue Scholar assigns back into post frontmatter.
- Articles published elsewhere (for example in The Conversation) are listed with their publisher, an external URL and an archived link. They are left out of the Rogue Scholar feed so they don't get a second DOI.
- Posts are in English, with some in French (frontmatter `lang: "fr"`). Some posts have co-authors.
- Static build, deployed to GitHub Pages from `main`. Pagefind provides search, Giscus provides comments, and Open Graph images are generated at build time.

## Capabilities and Constraints

- **Published post URLs never change.** Rogue Scholar identifies posts by URL, and DOIs resolve to those URLs. Any redesign of routing or slugs has to keep existing URLs working.
- **Licence:** blog posts are CC BY 4.0, which Rogue Scholar requires.
- **Performance is a hard requirement.** Pages have to load fast even on a poor connection. A 100 Lighthouse score was one of the reasons this template was chosen, and it is the baseline to keep. Ship almost no JavaScript and keep image weight down. Raster images are WebP; AVIF was ruled out because it isn't supported on every machine.
- **Readability comes first** (see Accessibility).
- **Analytics:** GoatCounter, a lightweight hit counter, is loaded in the footer. "No tracking" is not a product rule.
  - *Open issue:* the About page says "It does not track you", which contradicts this. The wording is Arthur's to settle.
- **Theme credit:** the footer credit to the original astro-scholar theme (Shravan Goswami) stays. Arthur sees it as good practice and as a way to pay the author back with visibility, even though the design has moved far from the original template.
- **Not yet decided:** the `/now` and `/uses` pages still contain placeholder text.

## Brand Commitments

- **Name:** Arthur Brugière. **Site description:** "Computer Researcher / IT Geek".
- **Voice:** casual and first-person, with dry humour at his own expense. He values plain text, plain URLs, and things people can use without signing up. He is impatient with software that treats its users as the product. Posts are written by Arthur in his own voice.

## Evidence on Hand

- Publications: `src/data/publications.bib`, rendered on `/publications`.
- Research projects: `src/data/projects.json`. Examples: SIMPLE, STAR-FARM, COMOKIT, ESCAPE, EVEIL, TANGO.
- Software: `src/data/software.json`. Examples: GAMA Platform, SIMPLE WebPlatform.
- Co-authors and team: `src/data/authors.json`.
- CV: `/resume.pdf`.
- Blog posts from 2026-05 onwards, most with Rogue Scholar DOIs.
- Slash pages: about, colophon, geek, now, uses.
- There are no testimonials, client logos or traffic numbers. Don't invent any.

## Product Principles

1. **Permanent things stay permanent.** URLs, DOIs, licences and citation metadata outlast any redesign.
2. **Fast on a bad connection beats decoration.** Every byte and every script has to justify itself.
3. **Reading comes first.** A post is a document someone may follow step by step or cite. Structure and legibility come before style.
4. **One record, two ways in.** The CV and the notebook link to each other, and neither is buried behind the other.
5. **Plain and honest.** Make no claim the content can't back up, and don't ask readers to sign up for anything.

## Accessibility & Inclusion

Readability and accessibility are hard requirements, with WCAG 2.2 AA as the minimum. French posts must set the right language attribute so screen readers and hyphenation work.
