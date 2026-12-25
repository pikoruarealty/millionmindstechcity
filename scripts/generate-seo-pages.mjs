import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { buildEnquiryPopup } from './enquiry-popup-build.mjs';

const ROOT = process.cwd();
const ORIGIN = 'https://www.millionmindstechcity.in';
const UPDATED = '2026-09-01';
const OPERATOR = 'Leasing Research Desk';
// On every page except the homepage, which has the enquiry form in the page itself.
const PAGE_SCRIPTS = '<script src="/scripts/analytics.js" defer></script><script src="/scripts/enquiry-popup.js" defer></script>';

// Page text lives in data files, so it can be edited without touching this script,
// which runs in the hosting build next to the site's secret settings.
//   seo/core-pages.json       project, office and research pages
//   seo/expansion-pages.json  location, commercial and decision guides
//   seo/project-pages.json    master plan, brochure and rent
//   seo/home-meta.json        homepage title, description and dates
// The policy pages stay below on purpose: only people change them.
const readJson = async file => JSON.parse(await readFile(path.join(ROOT, file), 'utf8'));
const pages = await readJson('seo/core-pages.json');
const home = await readJson('seo/home-meta.json');

const trustPages = [
  ['/about', 'About This Website | Million Minds Tech City Ahmedabad Guide', 'Learn who operates this independent Million Minds Tech City information and leasing-assistance website, its purpose and its limitations.', 'About This Website', 'millionmindstechcity.in is operated independently as an independent real-estate information and leasing-assistance website. It is not the official developer website and does not claim ownership of the Million Minds Tech City name or project.', [['Purpose', ['We organise public project, location, company and workplace information so business occupiers can research options and request a leasing conversation.']], ['Independence and attribution', ['Million Minds Tech City is developed by Ganesh Housing Limited. Project names, logos and trademarks belong to their respective owners.']], ['Corrections', ['Send a source-backed correction through the contact page. Material factual corrections are reviewed and dated.']]], ['/editorial-policy', '/sources-methodology', '/disclaimer']],
  ['/contact', 'Contact Us | Million Minds Tech City Enquiries', 'Contact the independent leasing-assistance team for Million Minds Tech City office requirements, source corrections or website questions.', 'Contact the Leasing & Research Team', 'Use the main enquiry form to discuss office-space requirements or send a source-backed factual correction. Site visits are arranged by appointment and availability must be confirmed.', [['Leasing enquiries', ['Provide organisation name, team size, target area, timing, fit-out needs and contact details through the homepage enquiry form.']], ['Editorial corrections', ['Include the page URL, disputed statement, proposed correction and a primary or authoritative source.']], ['Contact details', ['Phone: +91 99049 69298.']]], ['/', '/about', '/disclaimer']],
  ['/editorial-policy', 'Editorial Policy | Million Minds Tech City Independent Guide', 'Read the editorial, correction, sourcing and AI-assistance standards used by this independent Ahmedabad commercial-property website.', 'Editorial Policy', 'Our editorial goal is to publish useful, clear and verifiable information for commercial-property decision-makers while separating facts, public reporting, analysis and leasing communication.', [['Standards', ['We prefer primary developer, company, regulatory and government documents, followed by reputable business media. We do not invent prices, occupiers, certifications, distances or availability.']], ['Corrections and updates', ['Material changes are reviewed against sources and reflected in the visible updated date. Promotional copy does not override evidence.']], ['AI assistance', ['Technology may assist drafting and structure, but factual claims require human review against cited material before publication.']]], ['/sources-methodology', '/disclaimer', '/about']],
  ['/sources-methodology', 'Sources & Methodology | Million Minds Tech City Research', 'See how Million Minds Tech City project, company, location and office-market claims are sourced, verified, labelled and updated.', 'Sources & Verification Methodology', 'We use a source hierarchy and dated status labels so readers can distinguish official specifications, corporate disclosures, media reporting and independent analysis.', [['Source hierarchy', ['Priority order: project or developer documentation; stock-exchange and regulatory filings; government sources; company announcements; reputable national business media; high-quality secondary research.']], ['Verification labels', ['“Published” describes a source’s statement. “Reported” does not confirm operational status. “Planned” is not treated as delivered. Live price and availability claims require current written confirmation.']], ['Review process', ['Each important page carries an updated date and source list. Conflicts are resolved in favour of the more authoritative and recent source, with cautious wording where uncertainty remains.']]], ['/editorial-policy', '/million-minds-tech-city-companies', '/disclaimer']],
  ['/privacy-policy', 'Privacy Policy | millionmindstechcity.in', 'Read how millionmindstechcity.in handles enquiry details, technical information, service providers, retention and privacy requests.', 'Privacy Policy', 'This policy explains how the independent website operator handles information submitted through enquiry and verification forms. It should be read together with the terms and disclaimer.', [['Information collected', ['Forms may collect name, email, phone number, company or property requirement, messages and verification data. Basic device and request information may be processed for security and service operation.']], ['How information is used', ['Information is used to respond to enquiries, arrange follow-up, prevent abuse, operate the website and comply with legal obligations. It is not presented as a public tenant or visitor record.']], ['Website analytics', ['We use Google Analytics to understand how the website is used: pages viewed, approximate location, device type, how a visitor arrived, taps on the phone number, and whether an enquiry was sent. We do not send names, phone numbers, email addresses or messages to Google Analytics, and advertising features are switched off.', 'Google Analytics uses cookies to recognise a returning browser. You can block or delete them in your browser settings and the website will still work. If your browser blocks Google Analytics, our server still counts that an enquiry was sent, without any of your details. Analytics cookies are not used for visitors in the European Economic Area, the United Kingdom or Switzerland.']], ['Service providers and requests', ['Infrastructure, email, verification, analytics and data providers may process information on the operator’s behalf. For access, correction or deletion questions, call +91 99049 69298.']]], ['/terms', '/disclaimer', '/contact']],
  ['/terms', 'Website Terms | millionmindstechcity.in', 'Read the terms governing use of this independent Million Minds Tech City information and leasing-assistance website.', 'Website Terms', 'By using this website, you agree that its content is general information and does not replace legal, tax, technical, investment or real-estate advice.', [['No offer or guarantee', ['Content, images and enquiries do not constitute a binding offer. Availability, specifications, approvals, prices and commercial terms must be confirmed in current written documents.']], ['Intellectual property', ['Project names, logos and third-party marks belong to their respective owners. Website-original editorial content may not be republished without permission.']], ['Liability and changes', ['The operator aims for accuracy but cannot guarantee that every third-party source remains current. Terms and content may be updated when facts or services change.']]], ['/privacy-policy', '/disclaimer', '/contact']],
  ['/disclaimer', 'Independent Website Disclaimer | Million Minds Tech City Guide', 'Important independent-site, project-information, availability, pricing and professional-advice disclaimers for millionmindstechcity.in.', 'Independent Website Disclaimer', 'millionmindstechcity.in is an independent real-estate information and leasing-assistance website operated independently. It is not the official website of the project developer.', [['Project and trademarks', ['Million Minds Tech City is developed by Ganesh Housing Limited. Project names, logos, images and trademarks belong to their respective owners. References are for identification and informational purposes.']], ['Verify before deciding', ['Information, plans, specifications, certifications, companies, availability and commercial terms can change. Obtain current primary documents and independent professional advice before a transaction.']], ['No ranking or investment promise', ['The website does not guarantee search rankings, occupancy, returns, suitability, incentives or future delivery. Publicly reported occupiers are not automatically confirmed as currently operating.']]], ['/about', '/sources-methodology', '/contact']]
];

for (const [route, title, desc, h1, intro, sections, related] of trustPages) pages.push({ route, title, desc, eyebrow: 'Transparency', h1, intro, facts: [['Operator', 'Independent leasing desk'], ['Website status', 'Independent information and leasing assistance'], ['Updated', '']], sections, faqs: [], related, sources: [] });

pages.push(...await readJson('seo/expansion-pages.json'), ...await readJson('seo/project-pages.json'));

const seoOverrides = {
  '/contact': { updated: '2026-12-25' },
  '/privacy-policy': { updated: '2026-12-25' },
  '/disclaimer': { title: 'Independent Website Disclaimer | Million Minds', updated: '2026-09-12' },
  '/terms': { desc: 'Read the terms governing this independent Million Minds Tech City information and leasing-assistance website, including important limitations.', updated: '2026-09-12' }
};
for (const page of pages) Object.assign(page, seoOverrides[page.route] || {});

const labels = Object.fromEntries(pages.map(p => [p.route, p.h1]));
Object.assign(labels, { '/': 'Million Minds Tech City Ahmedabad', '/blog': 'Research & Guides' });

function esc(value) { return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
// Section text may contain [anchor text](/internal-route) links; validate-seo checks every target exists.
function inlineLinks(html) { return html.replace(/\[([^\]]+)\]\((\/[a-z0-9\/-]*)\)/g,'<a href="$2">$1</a>'); }
function fileFor(route) { if (route === '/blog') return 'blog/index.html'; return route.slice(1) + '.html'; }
function prefixFor(file) { return file.includes('/') ? '..' : '.'; }
function renderLinks(routes) { return routes.map(route => '<a class="related-card" href="' + route + '"><small>Explore</small><strong>' + esc(labels[route] || route) + '</strong></a>').join(''); }
function renderSiteIndex(currentRoute) {
  const trustRoutes = new Set(['/about', '/contact', '/editorial-policy', '/sources-methodology', '/privacy-policy', '/terms', '/disclaimer']);
  const allRoutes = ['/', '/blog', ...pages.map(page => page.route)].filter(route => route !== currentRoute);
  const groups = [
    ['Core Million Minds Tech City pages', allRoutes.filter(route => route === '/' || route.startsWith('/million-minds-tech-city') || route === '/m-one-million-minds-tech-city')],
    ['Ahmedabad office and commercial guides', allRoutes.filter(route => !route.startsWith('/blog') && !route.startsWith('/localities') && route !== '/' && route !== '/areas-near-million-minds-tech-city' && !route.startsWith('/million-minds-tech-city') && route !== '/m-one-million-minds-tech-city' && !trustRoutes.has(route))],
    ['Ahmedabad locality guides', allRoutes.filter(route => route.startsWith('/localities') || route === '/areas-near-million-minds-tech-city')],
    ['Research and decision guides', allRoutes.filter(route => route === '/blog' || route.startsWith('/blog/'))],
    ['About, policies and contact', allRoutes.filter(route => trustRoutes.has(route))]
  ];
  return groups.map(([heading, routes]) => '<section class="article-section site-index-group"><h2>' + esc(heading) + '</h2><div class="related-grid">' + renderLinks(routes) + '</div></section>').join('');
}
function renderPage(p) {
  const file = fileFor(p.route); const prefix = prefixFor(file); const url = ORIGIN + p.route; const image = p.image || ORIGIN + '/images/og/million-minds-tech-city-ahmedabad.webp';
  const pageUpdated = p.updated || UPDATED;
  const updatedLabel = new Date(pageUpdated + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const crumbs = [{ name: 'Home', item: ORIGIN + '/' }, ...(p.article ? [{ name: 'Blog', item: ORIGIN + '/blog' }] : []), { name: p.h1, item: url }];
  const projectRef = { '@id': ORIGIN + '/#million-minds-tech-city' };
  const pageSchema = p.article ? { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.h1, description: p.desc, datePublished: pageUpdated, dateModified: pageUpdated, author: { '@id': ORIGIN + '/#operator' }, publisher: { '@id': ORIGIN + '/#operator' }, mainEntityOfPage: url, image: { '@id': ORIGIN + '/#primary-image' }, about: projectRef } : { '@context': 'https://schema.org', '@type': p.route === '/about' ? 'AboutPage' : 'WebPage', name: p.h1, description: p.desc, url, dateModified: pageUpdated, isPartOf: { '@id': ORIGIN + '/#website' }, about: projectRef };
  const identitySchema = { '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite', '@id': ORIGIN + '/#website', name: 'Million Minds Tech City Ahmedabad - Independent Information', url: ORIGIN + '/', publisher: { '@id': ORIGIN + '/#operator' } }, { '@type': 'Organization', '@id': ORIGIN + '/#operator', name: 'Leasing Research Desk', url: ORIGIN + '/', description: 'Independent real-estate information and enquiry-assistance website operator.' }, { '@type': 'Place', '@id': ORIGIN + '/#million-minds-tech-city', name: 'Million Minds Tech City', description: 'Integrated technology and business development in Ahmedabad.', address: { '@type': 'PostalAddress', streetAddress: 'Behind Nirma University, Off SG Highway', addressLocality: 'Ahmedabad', addressRegion: 'Gujarat', postalCode: '382470', addressCountry: 'IN' } }, { '@type': 'ImageObject', '@id': ORIGIN + '/#primary-image', contentUrl: image, caption: 'Million Minds Tech City Ahmedabad independent guide branding' }] };
  const breadcrumbSchema = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.item })) };
  const faqSchema = p.faqs?.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faqs.map(([question, answer]) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } })) } : null;
  const facts = p.facts.map(([a,b]) => '<div class="fact"><strong>' + esc(a) + '</strong><span>' + esc(b || updatedLabel) + '</span></div>').join('');
  const table = p.table ? '<div class="table-wrap"><table><thead><tr>' + p.table.headers.map(x => '<th>' + esc(x) + '</th>').join('') + '</tr></thead><tbody>' + p.table.rows.map(row => '<tr>' + row.map(x => '<td>' + esc(x) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' : '';
  const resourceLink = p.resourceLink ? '<p class="document-link"><a class="button" data-source href="' + esc(p.resourceLink[1]) + '" target="_blank" rel="noopener noreferrer">' + esc(p.resourceLink[0]) + '</a></p>' : '';
  const contactLinks = p.route === '/contact' ? '<p style="display:flex;flex-wrap:wrap;gap:14px 24px;align-items:center;margin:0 0 32px"><a class="button" href="/#contact">Open the enquiry form</a><a class="text-link" href="tel:+919904969298" style="white-space:nowrap">Call +91 99049 69298</a></p>' : '';
  const sections = p.sections.map(([h, paras]) => {
    const paragraphs = Array.isArray(paras) ? paras : [paras];
    return '<section class="article-section"><h2>' + esc(h) + '</h2>' + paragraphs.map(x => '<p>' + inlineLinks(esc(x)) + '</p>').join('') + '</section>';
  }).join('');
  const siteIndex = p.siteIndex ? renderSiteIndex(p.route) : '';
  const faq = p.faqs?.length ? '<section class="faq"><div class="shell faq-grid"><div><span class="section-label">Questions answered</span><h2>Frequently asked questions</h2></div><div class="faq-list">' + p.faqs.map(([q,a], i) => '<details' + (i === 0 ? ' open' : '') + '><summary>' + esc(q) + '</summary><p>' + esc(a) + '</p></details>').join('') + '</div></div></section>' : '';
  const sources = p.sources?.length ? '<section class="article-section sources"><h2>Sources</h2><ol>' + p.sources.map(([name, href]) => '<li>' + (href ? '<a data-source href="' + esc(href) + '" rel="noopener noreferrer">' + esc(name) + '</a>' : esc(name)) + '</li>').join('') + '</ol><p>Source access and page review date: ' + esc(updatedLabel) + '.</p></section>' : '';
  const authorNote = '<aside class="author-note" aria-label="Editorial review"><strong>Reviewed by ' + esc(OPERATOR) + '</strong><p>We check key claims against published sources. <a href="/sources-methodology">How we verify facts</a>.</p></aside>';
  return '<!doctype html>\n<html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#0d1b2e">\n' +
    '<title>' + esc(p.title) + '</title><meta name="description" content="' + esc(p.desc) + '"><meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1"><link rel="canonical" href="' + url + '">\n' +
    '<meta property="og:type" content="' + (p.article ? 'article' : 'website') + '"><meta property="og:title" content="' + esc(p.title) + '"><meta property="og:description" content="' + esc(p.desc) + '"><meta property="og:url" content="' + url + '"><meta property="og:image" content="' + image + '"><meta property="og:site_name" content="Million Minds Tech City Ahmedabad - Independent Information">\n' +
    '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="' + esc(p.title) + '"><meta name="twitter:description" content="' + esc(p.desc) + '"><meta name="twitter:image" content="' + image + '"><link rel="stylesheet" href="' + prefix + '/styles/landing-pages.css">\n' +
    '<script type="application/ld+json">' + JSON.stringify(identitySchema).replace(/</g, '\\u003c') + '</script><script type="application/ld+json">' + JSON.stringify(pageSchema).replace(/</g, '\\u003c') + '</script><script type="application/ld+json">' + JSON.stringify(breadcrumbSchema).replace(/</g, '\\u003c') + '</script>' + (faqSchema ? '<script type="application/ld+json">' + JSON.stringify(faqSchema).replace(/</g, '\\u003c') + '</script>' : '') + PAGE_SCRIPTS + '</head><body>\n' +
    '<header class="site-header"><nav class="nav shell" aria-label="Primary navigation"><a class="brand" href="/" aria-label="Million Minds Tech City home"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span><span class="brand-copy">Million <strong>Minds</strong><small>Tech City</small></span></a><div class="nav-links"><a href="/office-space-ahmedabad">Office space</a><a href="/million-minds-tech-city-address-location">Location</a><a href="/million-minds-tech-city-amenities">Amenities</a><a href="/m-one-million-minds-tech-city">M One</a><a href="/blog">Guides</a><a class="nav-cta" href="/#contact">Enquire</a></div></nav></header>\n' +
    '<main><section class="hero article-hero" style="background-image:url(\'' + prefix + '/images/08_rockefeller-center.webp\')"><div class="shell"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a>' + (p.article ? '<span>/</span><a href="/blog">Blog</a>' : '') + '<span>/</span><span aria-current="page">' + esc(p.h1) + '</span></nav><span class="eyebrow">' + esc(p.eyebrow) + '</span><h1>' + esc(p.h1) + '</h1><p class="hero-copy">' + esc(p.desc) + '</p></div></section>\n' +
    '<article class="article shell"><div class="article-meta">By ' + esc(OPERATOR) + ' · Updated <time datetime="' + pageUpdated + '">' + esc(updatedLabel) + '</time></div>' + contactLinks + '<div class="facts">' + facts + '</div>' + resourceLink + table + sections + siteIndex + sources + authorNote + '</article>' + faq +
    '<section class="related"><div class="shell"><span class="section-label">Related pages</span><h2>Explore more</h2><div class="related-grid">' + renderLinks(p.related) + '</div></div></section><section class="cta"><div class="shell"><h2>Looking for a space?</h2><p>Tell us what you need.</p><a class="button" href="/#contact">Enquire now</a></div></section></main>\n' +
    '<footer class="site-footer"><div class="shell"><div class="footer-row"><span>Independent information & leasing assistance</span><a href="/disclaimer">Disclaimer</a></div><p class="footer-disclaimer">Independent project information. Verify details before making a decision.</p><nav class="legal-links" aria-label="Legal"><a href="/site-index">Site index</a><a href="/about">About</a><a href="/editorial-policy">Editorial policy</a><a href="/sources-methodology">Sources</a><a href="/privacy-policy">Privacy</a><a href="/terms">Terms</a><a href="/contact">Contact</a></nav></div></footer></body></html>\n';
}

await writeFile(path.join(ROOT, 'scripts/enquiry-popup.js'), buildEnquiryPopup(await readFile(path.join(ROOT, 'index.html'), 'utf8')), 'utf8');

for (const p of pages) {
  const file = fileFor(p.route); const target = path.join(ROOT, file);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, renderPage(p), 'utf8');
}

const legacyRedirects = { '/office-space-near-vaishnodevi-circle': '/office-space-vaishnodevi-circle-ahmedabad' };
for (const [oldRoute, newRoute] of Object.entries(legacyRedirects)) {
  const target = path.join(ROOT, fileFor(oldRoute));
  const redirectHtml = '<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page Moved | Million Minds Tech City Guide</title><meta name="robots" content="noindex,follow"><link rel="canonical" href="' + ORIGIN + newRoute + '"><meta http-equiv="refresh" content="0;url=' + newRoute + '"></head><body><main><h1>This page has moved</h1><p><a href="' + newRoute + '">Continue to the updated Vaishnodevi Circle office guide.</a></p></main></body></html>';
  await writeFile(target, redirectHtml, 'utf8');
}

const blogCards = pages.filter(page => page.article).map(page => '<article class="blog-card"><span>Guide · Updated ' + esc(page.updated || UPDATED) + '</span><h2><a href="' + page.route + '">' + esc(page.title) + '</a></h2><p>' + esc(page.desc) + '</p><a class="text-link" href="' + page.route + '">Read guide →</a></article>').join('');
const blogIndexSchema = { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', name: 'Million Minds Tech City Insights', url: ORIGIN + '/blog', description: 'Source-backed Million Minds Tech City and Ahmedabad office insights.', about: { '@id': ORIGIN + '/#million-minds-tech-city' } }, { '@type': 'Organization', '@id': ORIGIN + '/#operator', name: 'Leasing Research Desk', url: ORIGIN + '/' }, { '@type': 'Place', '@id': ORIGIN + '/#million-minds-tech-city', name: 'Million Minds Tech City' }] };
const blogIndex = '<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Million Minds Tech City Blog | Ahmedabad Office & GCC Insights</title><meta name="description" content="Read source-backed guides on Million Minds Tech City, M One, SG Highway, Ahmedabad office leasing, IT/ITeS SEZs, GCC location strategy and project updates."><meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1"><link rel="canonical" href="' + ORIGIN + '/blog"><meta property="og:type" content="website"><meta property="og:title" content="Million Minds Tech City Blog | Ahmedabad Office & GCC Insights"><meta property="og:description" content="Source-backed Million Minds Tech City and Ahmedabad office insights."><meta property="og:url" content="' + ORIGIN + '/blog"><meta property="og:image" content="' + ORIGIN + '/images/08_rockefeller-center.webp"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="Million Minds Tech City Blog | Ahmedabad Office & GCC Insights"><meta name="twitter:description" content="Source-backed Million Minds Tech City and Ahmedabad office insights."><link rel="stylesheet" href="../styles/landing-pages.css"><script type="application/ld+json">' + JSON.stringify(blogIndexSchema) + '</script></head><body><header class="site-header"><nav class="nav shell" aria-label="Primary navigation"><a class="brand" href="/" aria-label="Million Minds Tech City home"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span><span class="brand-copy">Million <strong>Minds</strong><small>Tech City</small></span></a><div class="nav-links"><a href="/office-space-ahmedabad">Office space</a><a href="/million-minds-tech-city-address-location">Location</a><a href="/million-minds-tech-city-amenities">Amenities</a><a href="/m-one-million-minds-tech-city">M One</a><a class="nav-cta" href="/#contact">Enquire</a></div></nav></header><main><section class="hero article-hero" style="background-image:url(\'../images/09_rsp.webp\')"><div class="shell"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Blog</span></nav><span class="eyebrow">Independent research</span><h1>Million Minds Tech City Insights</h1><p class="hero-copy">Clear, source-backed guides for office decisions in Ahmedabad.</p></div></section><section class="blog-index shell">' + blogCards + '</section></main><footer class="site-footer"><div class="shell"><div class="footer-row"><span>Independent information & leasing assistance</span><a href="/disclaimer">Disclaimer</a></div><p class="footer-disclaimer">Independent project information. Verify details before making a decision.</p></div></footer></body></html>';
const blogListSchema = { '@context': 'https://schema.org', '@graph': [{ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: ORIGIN + '/' }, { '@type': 'ListItem', position: 2, name: 'Research & Guides', item: ORIGIN + '/blog' }] }, { '@type': 'ItemList', name: 'Million Minds Tech City research guides', numberOfItems: pages.filter(page => page.article).length, itemListElement: pages.filter(page => page.article).map((page, index) => ({ '@type': 'ListItem', position: index + 1, name: page.h1, url: ORIGIN + page.route })) }] };
const enhancedBlogIndex = blogIndex
  .replaceAll('Million Minds Tech City Blog | Ahmedabad Office & GCC Insights', 'Million Minds Tech City Blog | Ahmedabad Offices')
  .replaceAll(ORIGIN + '/images/08_rockefeller-center.webp', ORIGIN + '/images/og/million-minds-tech-city-ahmedabad.webp')
  .replace('</head>', '<meta name="twitter:image" content="' + ORIGIN + '/images/og/million-minds-tech-city-ahmedabad.webp"><script type="application/ld+json">' + JSON.stringify(blogListSchema).replace(/</g, '\\u003c') + '</script>' + PAGE_SCRIPTS + '</head>');
await mkdir(path.join(ROOT, 'blog'), { recursive: true });
await writeFile(path.join(ROOT, 'blog/index.html'), enhancedBlogIndex, 'utf8');

const notFound = '<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page Not Found | Million Minds Tech City Guide</title><meta name="robots" content="noindex, follow"><link rel="stylesheet" href="./styles/landing-pages.css">' + PAGE_SCRIPTS + '</head><body><main class="not-found shell"><span class="eyebrow">404</span><h1>That page could not be found.</h1><p>Use the project guide, location pages or research hub to continue.</p><p><a class="button" href="/">Return home</a> <a class="text-link" href="/blog">Browse guides</a></p></main></body></html>';
await writeFile(path.join(ROOT, '404.html'), notFound, 'utf8');

const keywordStrategy = {
  '/': ['million minds tech city ahmedabad', ['million minds tech city', 'Million Minds Ahmedabad project guide', 'MMTC Ahmedabad'], 'brand/entity', 'P0'],
  '/million-minds-tech-city-address-location': ['million minds tech city address', ['million minds tech city location', 'million minds tech city Ahmedabad map'], 'informational/navigational', 'P0'],
  '/million-minds-tech-city-companies': ['million minds tech city companies', ['companies in million minds tech city', 'million minds tech city occupiers'], 'informational/navigational', 'P0'],
  '/m-one-million-minds-tech-city': ['M One Ahmedabad', ['M One Million Minds Tech City', 'M One Ahmedabad specifications'], 'informational/commercial', 'P0'],
  '/million-minds-tech-city-office-space': ['million minds tech city office space', ['million minds tech city leasing', 'Grade A office space Ahmedabad'], 'commercial', 'P0'],
  '/million-minds-tech-city-developer': ['million minds tech city developer', ['who developed million minds tech city', 'Ganesh Housing Million Minds Tech City'], 'informational/navigational', 'P0'],
  '/million-minds-tech-city-specifications': ['million minds tech city specifications', ['M One specifications Ahmedabad', 'million minds tech city floor plate'], 'informational/commercial', 'P0'],
  '/million-minds-tech-city-sez': ['million minds tech city SEZ', ['million minds tech city IT SEZ', 'IT SEZ Ahmedabad'], 'informational/commercial', 'P0'],
  '/gcc-office-space-ahmedabad': ['GCC office space Ahmedabad', ['Global Capability Centre office Ahmedabad', 'Gujarat GCC office space'], 'commercial/research', 'P1'],
  '/million-minds-tech-city-news': ['million minds tech city latest news', ['million minds tech city updates', 'M One Ahmedabad news'], 'freshness/informational', 'P1'],
  '/office-space-sg-highway-ahmedabad': ['office space SG Highway Ahmedabad', ['Grade A office space SG Highway Ahmedabad', 'office leasing SG Highway Ahmedabad'], 'commercial', 'P1'],
  '/office-space-ahmedabad': ['office space Ahmedabad', ['office space for rent Ahmedabad', 'commercial office space Ahmedabad', 'office for lease Ahmedabad', 'Grade A office space Ahmedabad'], 'transactional/commercial', 'P0'],
  '/office-space-near-gift-city': ['office space near GIFT City', ['office space Ahmedabad GIFT City corridor', 'commercial office near GIFT City Ahmedabad'], 'commercial/research', 'P1'],
  '/it-park-ahmedabad': ['IT park Ahmedabad', ['tech park Ahmedabad', 'SEZ IT park Ahmedabad'], 'commercial/research', 'P1'],
  '/localities/s-g-highway-ahmedabad': ['SG Highway Ahmedabad business district', ['SG Highway commercial corridor', 'business park Ahmedabad SG Highway'], 'local informational', 'P1'],
  '/office-space-vaishnodevi-circle-ahmedabad': ['office space Vaishnodevi Circle Ahmedabad', ['commercial office near Vaishnodevi Circle', 'office space north SG Highway Ahmedabad'], 'commercial/research', 'P1'],
  '/large-office-space-ahmedabad': ['large office space Ahmedabad', ['large floor plate office Ahmedabad', 'enterprise office space Ahmedabad'], 'commercial/research', 'P2'],
  '/managed-office-ahmedabad-sg-highway': ['managed office SG Highway Ahmedabad', ['managed office Ahmedabad', 'managed workspace Million Minds Tech City'], 'commercial/research', 'P2'],
  '/blog': ['million minds tech city blog', ['Ahmedabad office space guide', 'GCC Ahmedabad insights'], 'editorial hub', 'P1']
};
function metadataRecord(route, title, description, h1, article = false) {
  const strategy = keywordStrategy[route] || [h1.toLowerCase(), [], article ? 'editorial/informational' : 'informational', article ? 'P1' : 'P2'];
  return { slug: route, canonical_url: ORIGIN + (route === '/' ? '/' : route), title, meta_description: description, h1, primary_keyword: strategy[0], secondary_keywords: strategy[1], search_intent: strategy[2], priority: strategy[3], last_modified: UPDATED, og_title: title, og_description: description, og_image: ORIGIN + '/images/08_rockefeller-center.webp', schema_types: article ? ['WebSite', 'Organization', 'Place', 'BlogPosting', 'BreadcrumbList', 'ImageObject'] : ['WebSite', 'Organization', 'Place', route === '/about' ? 'AboutPage' : 'WebPage', 'BreadcrumbList', 'ImageObject'] };
}
const metadata = {
  '/': { ...metadataRecord('/', home.title, home.description, 'Million Minds Tech City Ahmedabad'), last_modified: home.content_updated, og_image: ORIGIN + '/images/og/million-minds-tech-city-ahmedabad.webp' },
  '/blog': { ...metadataRecord('/blog', 'Million Minds Tech City Blog | Ahmedabad Offices', 'Read source-backed guides on Million Minds Tech City, M One, SG Highway, Ahmedabad office leasing, IT/ITeS SEZs, GCC location strategy and project updates.', 'Million Minds Tech City Insights'), last_modified: '2026-09-12', og_image: ORIGIN + '/images/og/million-minds-tech-city-ahmedabad.webp', schema_types: ['CollectionPage', 'Organization', 'Place', 'BreadcrumbList', 'ItemList'] }
};
for (const p of pages) {
  metadata[p.route] = metadataRecord(p.route, p.title, p.desc, p.h1, Boolean(p.article));
  if (p.faqs?.length) metadata[p.route].schema_types.push('FAQPage');
}
for (const p of pages) {
  if (!p.primary_keyword) continue;
  Object.assign(metadata[p.route], {
    primary_keyword: p.primary_keyword,
    secondary_keywords: p.secondary_keywords || [],
    search_intent: p.search_intent || (p.article ? 'editorial/informational' : 'informational'),
    priority: p.priority || 'P2',
    last_modified: p.updated || UPDATED,
    og_image: p.image || ORIGIN + '/images/og/million-minds-tech-city-ahmedabad.webp'
  });
}
await writeFile(path.join(ROOT, 'seo/metadata.json'), JSON.stringify(metadata, null, 2) + '\n', 'utf8');
const keywordRows = Object.values(metadata).map(item => ({
  priority: item.priority,
  route: item.slug,
  primary: item.primary_keyword,
  secondary: item.secondary_keywords.join(' | '),
  intent: item.search_intent,
  title: item.title
})).sort((a, b) => a.priority.localeCompare(b.priority) || a.route.localeCompare(b.route));
const csvCell = value => '"' + String(value).replace(/"/g, '""') + '"';
const keywordCsv = ['priority,route,primary_keyword,secondary_keywords,search_intent,title', ...keywordRows.map(row => [row.priority, row.route, row.primary, row.secondary, row.intent, row.title].map(csvCell).join(','))].join('\n') + '\n';
await writeFile(path.join(ROOT, 'seo/keyword-map.csv'), keywordCsv, 'utf8');
const keywordMarkdown = '# Million Minds Tech City .in — Keyword & Page Map (' + Object.keys(metadata).length + ' indexable pages)\n\n' +
  'Updated: 13 September 2026  \nPrimary domain: `https://www.millionmindstechcity.in`  \nStrategy: one useful page per distinct search intent; no duplicate city-name or keyword-swapped doorway pages.\n\n' +
  '## How to use this map\n\nEach primary keyword has one owning URL. Secondary phrases are semantic variations to answer naturally, not a repetition target. Review Search Console queries and conversions monthly; consolidate pages if Google consistently treats two URLs as the same intent. Rankings are not guaranteed and depend on indexing, authority, links, competition, user response and technical quality.\n\n' +
  '## Route ownership\n\n| Priority | Index URL | Primary keyword | Secondary keyword cluster | Intent |\n|---|---|---|---|---|\n' +
  keywordRows.map(row => '| ' + [row.priority, '`' + row.route + '`', row.primary, row.secondary.replace(/\|/g, '·'), row.intent].map(value => String(value).replace(/\|/g, '\\|')).join(' | ') + ' |').join('\n') +
  '\n\n## Content governance\n\n- Keep the verified project location as “Behind Nirma University, Off SG Highway, Ahmedabad”; locality pages describe commute or shortlist context and must not invent alternate addresses.\n- Publish live rates, inventory, delivery, certification and occupancy only with a dated primary source or written project confirmation.\n- Keep visible FAQs aligned with `FAQPage` JSON-LD. Structured data can aid understanding but does not guarantee rich results.\n- Update pages when material facts change; do not change dates without a substantive review.\n- The `.com` and `.in` domains should not compete with duplicate indexable content. Consolidate authority to `.in` using server-side redirects and matching canonicals when deployment access permits.\n';
const researchNotes = '\n## Research basis\n\nGoogle recommends substantial, people-first content rather than pages created mainly to capture search traffic.[^1] Its spam policy specifically warns against substantially similar location or query pages that funnel visitors to the same destination.[^2] The expansion therefore uses a limited set of distinct decision intents instead of dozens of keyword-swapped pages. Google also requires structured data to represent visible page content and does not guarantee a rich result; each FAQ schema block mirrors the visible FAQ section.[^3] Project-location wording is anchored to current developer information.[^4]\n\n## Sources\n\n[^1]: [Google Search Central — Creating helpful, reliable, people-first content](https://developers.google.com/search/docs/fundamentals/creating-helpful-content), reviewed 12 September 2026.\n[^2]: [Google Search Central — Spam policies: doorway abuse and scaled content abuse](https://developers.google.com/search/docs/essentials/spam-policies), reviewed 12 September 2026.\n[^3]: [Google Search Central — General structured data guidelines](https://developers.google.com/search/docs/appearance/structured-data/sd-policies), reviewed 12 September 2026.\n[^4]: Project information, reviewed 12 September 2026.\n';
await writeFile(path.join(ROOT, 'SEO_KEYWORD_MAP_2026.md'), keywordMarkdown + researchNotes, 'utf8');
const sitemapRoutes = ['/', '/blog', ...pages.map(p => p.route)];
const pageUpdatedByRoute = Object.fromEntries(pages.map(page => [page.route, page.updated || UPDATED]));
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + sitemapRoutes.map(route => '  <url><loc>' + ORIGIN + (route === '/' ? '/' : route) + '</loc><lastmod>' + (route === '/' ? home.sitemap_lastmod : pageUpdatedByRoute[route] || UPDATED) + '</lastmod></url>').join('\n') + '\n</urlset>\n';
await writeFile(path.join(ROOT, 'sitemap.xml'), sitemap, 'utf8');
console.log('[generate-seo-pages] generated ' + (pages.length + 2) + ' crawlable pages');
