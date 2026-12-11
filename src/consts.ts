// Place any global data in this file.
// You can import this data from anywhere in your site by using the `import` keyword.

export const SITE_TITLE = 'Arthur Brugière';
export const SITE_DESCRIPTION = 'Research & software engineer · ACROSS Lab (IRD), Hanoi';

export const CV_URL = '/resume.pdf';

// Width of the smaller project card images generated next to the 1200px social images.
export const PROJECT_THUMB_WIDTH = 960;

// Default author (authors.json id) for posts that don't list `authors`.
export const SITE_AUTHOR_ID = 'arthur-brugiere';

// Licence of the blog posts. Rogue Scholar needs CC BY to archive them and mint DOIs.
export const CONTENT_LICENSE = {
  name: 'CC BY 4.0',
  url: 'https://creativecommons.org/licenses/by/4.0/',
};

// Rogue Scholar archives the posts and gives them DOIs. Owner's profile page there.
export const ROGUE_SCHOLAR_URL = 'https://rogue-scholar.org/people/0000-0001-7220-449X';

export const CONTACT = {
  organization: 'ACROSS Lab (IRD)',
  addressLines: [
    'Hanoi, Vietnam',
  ],
  emails: [
    'arthur.brugiere@ird.fr',
  ],
};

export type SocialIcon = 'website' | 'scholar' | 'email' | 'github' | 'linkedin' | 'orcid';

export const SOCIAL_LINKS: ReadonlyArray<{
  label: string;
  href: string;
  icon: SocialIcon;
}> = [
  {
    label: 'GitHub',
    href: 'https://github.com/RoiArthurB',
    icon: 'github',
  },
  {
    label: 'ORCID',
    href: 'https://orcid.org/0000-0001-7220-449X',
    icon: 'orcid',
  },
  {
    label: 'Google Scholar',
    href: 'https://scholar.google.com/citations?user=Zk8mYXoAAAAJ',
    icon: 'scholar',
  },
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/arthurbrugiere/',
    icon: 'linkedin',
  },
];

export const GISCUS = {
  repo: 'RoiArthurB/roiarthurb.github.io' as `${string}/${string}`,
  repoId: 'R_kgDOSPu0kw',
  category: 'General',
  categoryId: 'DIC_kwDOSPu0k84C8QdB',
  mapping: 'pathname' as const,
  strict: '0' as const,
  reactionsEnabled: '1' as const,
  emitMetadata: '0' as const,
  inputPosition: 'top' as const,
  lang: 'en' as const,
};

export const FOOTER_CREDIT = {
  designerName: 'Shravan Goswami',
  designerUrl: 'https://shravangoswami.com',
  sourceLabel: 'Open Source',
  sourceUrl: 'https://github.com/shravanngoswamii/astro-scholar',
};
