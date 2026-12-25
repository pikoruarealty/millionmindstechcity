# Million Minds Tech City website (www.millionmindstechcity.in)

Static HTML site on Vercel. A push to `main` goes live by itself.

## How pages are built

- Page text: `seo/core-pages.json`, `seo/expansion-pages.json`, `seo/project-pages.json`; home page title and dates: `seo/home-meta.json`. Policy pages and the template: `scripts/generate-seo-pages.mjs`.
- `index.html`, `llms.txt` and `robots.txt` are edited by hand.
- The enquiry pop-up lives in `index.html`. The build copies it to `scripts/enquiry-popup.js` for all other pages, where a small card opens it.
- Every other `.html` file, `sitemap.xml`, `seo/metadata.json`, `seo/keyword-map.csv` and `SEO_KEYWORD_MAP_2026.md` are generated. Never edit them by hand.
- After an edit: `node scripts/seo-build.mjs`, then `node scripts/seo-verify.mjs`. No packages to install.
- When a page's text really changes, set its `updated` date; otherwise leave it.

## Rules for this site

- Never call it the official website or write as the developer (Ganesh Housing Limited). millionmindstechcity.com is the developer's site: a source of facts, not ours. Older planning files that say otherwise are wrong.
- Do not name the company that runs this site, link to its other websites, or share analytics IDs with them.
- No rent or sale prices: "price on request". No RERA number unless a person confirmed it on the official GujRERA website.
- Facts only from `seo/content-facts.json`, the developer's documents, stock-exchange filings, government sources and credible named news. Never from property portals or brokers. Keep "announced", "leased" and "operating" apart.
- One page per search intent (`seo/keyword-map.csv`). Improve pages; rarely add. Never remove an indexed page without a permanent redirect.
- Do not change the enquiry forms, pop-up and its timing, SMS code, `api/` or `supabase/` unless asked to.
- This repository can be public. No secrets, and no real figure from Search Console, analytics or enquiries, not even rounded, in files, commits, pull requests or logs.

## Weekly SEO agent

Rulebook `docs/SEO_AGENT.md`, reviewer `docs/SEO_REVIEW.md`, website inspection and report `docs/SEO_SITE_CHECK.md` (browser test `scripts/seo-site-test.mjs`), setup `docs/SEO_AGENT_SETUP.md`, history `docs/seo-log.md`, workflow `.github/workflows/seo-agent.yml`. A change goes live by itself only while the repository variable `SEO_AUTO_PUBLISH` is `on`.
