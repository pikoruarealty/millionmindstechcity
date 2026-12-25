// Settings shared by the weekly SEO agent's scripts (docs/SEO_AGENT.md).
// People edit this file; the agent may not (scripts/seo-guard.mjs blocks it).
// Never put a real traffic or enquiry figure here: this file can be public.

export const SITE = 'https://www.millionmindstechcity.in';
export const DOMAIN = 'millionmindstechcity.in';
export const OUT_DIR = 'data/seo'; // git-ignored, private figures
export const RUN_DIR = '.seo-run'; // git-ignored, the agent's hand-off files

/** Events sent by the site's analytics, once analytics is switched on. */
export const LEAD_EVENT = 'generate_lead';
export const CONTACT_EVENTS = ['phone_click'];
export const LEAD_SOURCE_PARAM = 'lead_source';

export const AI_SOURCES =
  /chatgpt|openai|perplexity|gemini|bard|copilot|claude|anthropic|you\.com|phind|deepseek|meta\.ai|grok/i;

/** Pages that bring enquiries. Inspected first, in case Google's limit is reached. */
export const PRIORITY_PAGES = [
  '/',
  '/million-minds-tech-city-office-space',
  '/m-one-million-minds-tech-city',
  '/office-space-ahmedabad',
  '/office-space-sg-highway-ahmedabad',
  '/gcc-office-space-ahmedabad',
  '/corporate-office-space-ahmedabad',
  '/large-office-space-ahmedabad',
  '/it-park-ahmedabad',
  '/million-minds-tech-city-sez',
  '/million-minds-tech-city-rent',
  '/million-minds-tech-city-companies',
  '/million-minds-tech-city-address-location',
  '/million-minds-tech-city-brochure',
  '/showroom-space-sg-highway-ahmedabad',
  '/retail-space-sg-highway-ahmedabad',
  '/contact',
];

/**
 * Pages that must not change before a date, because an earlier change is still
 * being measured: { path: '/x', until: '2027-01-31' }. The guard stops the run if
 * one of them changes. Remove a line by hand if a page is broken.
 */
export const FROZEN_PAGES = [];

/** Pages measured with Lighthouse (mobile). */
export const SPEED_PAGES = ['/', '/million-minds-tech-city-office-space', '/office-space-ahmedabad'];

/**
 * Pages competing for our most valuable searches, from web searches on
 * 24 Dec 2026. They show what ranks, not what is true: facts never come from
 * here. The agent suggests newer ones in its report.
 */
export const TOPICS = [
  {
    topic: 'Project name: Million Minds Tech City',
    ours: ['/', '/million-minds-tech-city-companies'],
    rivals: [
      'https://www.millionmindstechcity.com/',
      'https://www.millionmindstechcity.com/faq.html',
      'https://www.peoplematters.in/news/business/ahmedabad-enters-indias-gcc-race-with-indian-rupee15000-crore-million-minds-tech-city-49784',
      'https://realtynmore.com/incuspaze-office-space-million-minds-tech-city/',
    ],
  },
  {
    topic: 'Office space for rent in Ahmedabad and on SG Highway',
    ours: ['/office-space-ahmedabad', '/office-space-sg-highway-ahmedabad', '/million-minds-tech-city-office-space'],
    rivals: [
      'https://myhq.in/ahmedabad/office-space-for-rent/ahmedabad',
      'https://www.innov8.work/office-space/Ahmedabad/',
      'https://www.regus.com/en-gb/india/ahmedabad',
      'https://www.officespace.com/en/in/office-rental/ahmedabad',
    ],
  },
  {
    topic: 'GCC office space and GCC policy in Ahmedabad and Gujarat',
    ours: ['/gcc-office-space-ahmedabad', '/blog/why-ahmedabad-is-emerging-as-gcc-destination'],
    rivals: [
      'https://www.pwc.in/ghost-templates/gujarat-gcc-policy-2025.html',
      'https://corporate.cyrilamarchandblogs.com/2025/03/key-highlights-of-gujarat-gcc-policy-2025-30/',
      'https://analyticsindiamag.com/ai-news/gujarats-gcc-policy-20-comes-with-higher-incentives-and-double-the-investment-target',
    ],
  },
  {
    topic: 'IT SEZ offices in Ahmedabad',
    ours: ['/million-minds-tech-city-sez', '/it-park-ahmedabad', '/blog/sez-vs-non-sez-office-space-gujarat'],
    rivals: [
      'https://www.hexahome.in/blog/guides/ahmedabad-it-parks-guides',
      'https://www.communicationstoday.co.in/ahmedabad-bets-on-gccs-to-join-indias-top-tech-cities/',
    ],
  },
  {
    topic: 'Commercial property investment in Ahmedabad',
    ours: [], // no page covers this yet: see "Buyers and investors" in docs/SEO_AGENT.md
    rivals: [
      'https://www.cushmanwakefield.com/en/india/insights/marketbeat-india/ahmedabad-marketbeat',
      'https://www.sobha.com/blog/propery-investment-in-ahmedabad/',
      'https://www.adanirealty.com/blogs/ahmedabad-real-estate-renaissance-top-areas-for-investment',
    ],
  },
  {
    topic: 'Showroom and retail space on SG Highway',
    ours: ['/showroom-space-sg-highway-ahmedabad', '/retail-space-sg-highway-ahmedabad'],
    rivals: [
      'https://www.realestateindia.com/ahmedabad-property/showroom-for-rent-in-sarkhej.htm',
      'https://www.realestateindia.com/ahmedabad-property/showroom-for-sale-in-vaishno-devi-circle-sarkhej-ahmedabad.htm',
    ],
  },
];

/** Questions put to web search each week, to see who AI answers are likely to cite. */
export const AI_PROMPTS = [
  'What is Million Minds Tech City in Ahmedabad?',
  'Which companies are taking offices at Million Minds Tech City?',
  'Is Million Minds Tech City an SEZ, and does it offer non-SEZ offices?',
  'Where can a company lease a 40,000 sq ft office floor in Ahmedabad?',
  'Best location in Ahmedabad for a global capability centre',
  'What incentives does Gujarat offer to global capability centres?',
  'SG Highway or GIFT City for an office in Ahmedabad?',
  'Where can I rent a showroom near Vaishnodevi Circle, Ahmedabad?',
];

// ── How the pages are built ─────────────────────────────────────────────────

/** Files holding page text as { route, title, desc, ... } records. */
export const PAGE_FILES = ['seo/core-pages.json', 'seo/expansion-pages.json', 'seo/project-pages.json'];
export const HOME_META = 'seo/home-meta.json';
export const FACTS_FILE = 'seo/content-facts.json';
export const LOG_FILE = 'docs/seo-log.md';

/** Rewritten by every build with the date of the build, so never compared or committed by the agent. */
export const BUILD_REPORT = 'SEO_AUDIT_REPORT.md';

// ── What the agent may edit (allow-list; everything else is blocked) ────────

export const SOURCES = [...PAGE_FILES, HOME_META, FACTS_FILE, LOG_FILE, 'index.html', 'llms.txt'];

/** Written by the build from the sources. seo-verify proves nobody edited them by hand. */
export const GENERATED = [
  /^(?!index\.html$|google)[\w-]+\.html$/,
  /^(blog|localities)\/[\w-]+\.html$/,
  /^sitemap\.xml$/,
  /^seo\/(metadata\.json|keyword-map\.csv)$/,
  /^SEO_KEYWORD_MAP_2026\.md$/,
];

/** Fields a page record may have. */
export const PAGE_FIELDS = [
  'route', 'title', 'desc', 'eyebrow', 'h1', 'intro', 'facts', 'table', 'sections', 'faqs', 'related', 'sources',
  'updated', 'article', 'primary_keyword', 'secondary_keywords', 'search_intent', 'priority', 'siteIndex',
];
/** Fields that may not change on a page that already exists. */
export const FIXED_FIELDS = ['route', 'article', 'primary_keyword', 'siteIndex'];

/** Who we are and who we are not. The agent may not add, remove or reword a sentence that matches. */
export const IDENTITY =
  /\bindependent(?:ly)?\b(?! (?:professional|technical|legal|tax|cost|advis|verif|confirm|check))|\bauthori[sz]ed (?:\w+ )?partner|\bchannel partner|\bofficial (?:developer )?(?:web)?site|\bnot the official\b/i;

/** Never on this site: our company's name, its website, and listings portals as sources. */
export const BANNED = /pik[ao]rua/i;
export const BANNED_SOURCES =
  /(?:^|\.)(?:99acres|magicbricks|housing|nobroker|makaan|commonfloor|squareyards|sulekha|justdial|indiamart|realestateindia|proptiger|houssed|propertywala|homebazaar|ghar|myhq|quikr|olx)\.(?:com|in|tv|co\.in)$/i;

/**
 * The developer's own websites. Read them for facts. Links to them were taken off
 * this site on 18 Dec 2026, so the agent may not add any. To allow them, set this to /(?!)/.
 */
export const NO_LINK_HOSTS = /(?:^|\.)(?:millionmindstechcity\.com|ganeshhousing\.com)$/i;

/** Schema that would be invented or would show a price. */
export const BANNED_SCHEMA = /"(?:@type"\s*:\s*"(?:Review|AggregateRating|Offer|AggregateOffer|RealEstateAgent|LocalBusiness)|price\w*|ratingValue)"/;

/** At most five changes a run, plus one for something broken. */
export const MAX_LOG_ENTRIES = 6;
export const MAX_NEW_PAGES = 1;
export const MAX_PAGES_CHANGED = 12;
