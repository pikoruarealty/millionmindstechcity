// Tests scripts/seo-guard.mjs: makes pretend edits in memory, never on disk.
//   node scripts/test-seo-guard.mjs
import { existsSync, readFileSync } from 'node:fs';
import { guard } from './seo-guard.mjs';
import { FACTS_FILE, HOME_META, LOG_FILE } from './seo-agent-config.mjs';

const TODAY = '2030-01-16';
const CORE = 'seo/core-pages.json';
const GCC = '/gcc-office-space-ahmedabad';
const disk = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '');
const failures = [];
let count = 0;

/** edit(files) changes a pretend copy; files.json(name, fn) and files.text(name, fn). */
function run(edit, { frozen, log } = {}) {
  const copy = new Map();
  const get = (file) => copy.get(file) ?? disk(file);
  const files = {
    text: (file, fn) => copy.set(file, fn(get(file))),
    json: (file, fn) => {
      const data = JSON.parse(get(file));
      fn(data);
      copy.set(file, JSON.stringify(data, null, 2));
    },
    page: (route, fn) => files.json(CORE, (pages) => fn(pages.find((p) => p.route === route))),
  };
  edit(files);
  if (log !== '') files.text(LOG_FILE, (t) => `${t}\n### ${TODAY}: test\n${log ?? `Pages: \`${GCC}\`, the home page \`/\`, \`/new-page\``}\n`);
  return guard({ before: disk, after: get, changed: [...copy.keys()].filter((f) => get(f) !== disk(f)), today: TODAY, frozen });
}
function passes(label, edit, options) {
  count += 1;
  const { problems } = run(edit, options);
  if (problems.length) failures.push(`should pass: ${label}\n      ${problems.join('\n      ')}`);
}
function blocks(label, expected, edit, options) {
  count += 1;
  const { problems } = run(edit, options);
  if (!problems.some((p) => expected.test(p))) failures.push(`should be blocked: ${label}\n      got: ${problems.join(' | ') || 'nothing'}`);
}
function flags(label, expected, edit) {
  count += 1;
  const { problems, notes } = run(edit);
  if (problems.length || !notes.some((n) => expected.test(n))) failures.push(`should pass with a note: ${label}\n      got: ${[...problems, ...notes].join(' | ')}`);
}

const say = (text) => (f) => f.page(GCC, (p) => { p.sections[0][1] = [text]; p.updated = TODAY; });
const home = (fn) => (f) => {
  f.text('index.html', (html) => fn(html).replace(/("dateModified"\s*:\s*")[^"]+/, `$1${TODAY}`));
  f.json(HOME_META, (m) => Object.assign(m, { content_updated: TODAY, sitemap_lastmod: TODAY }));
};
const once = (from, to) => (html) => {
  if (!html.includes(from)) throw new Error(`the homepage no longer contains: ${from}`);
  return html.replace(from, to);
};
const newPage = (extra = {}) => (f) => f.json(CORE, (pages) => pages.push({
  route: '/new-page', title: 'A', desc: 'B', eyebrow: 'C', h1: 'D', intro: 'E', facts: [], sections: [], faqs: [], related: ['/'],
  sources: [['PIB', 'https://www.pib.gov.in/x']], updated: TODAY, primary_keyword: 'x', search_intent: 'commercial', ...extra,
}));

passes('no change', () => {}, { log: '' });
passes('better text, dated today', say('A GCC can start with one floor of about 42,000 sq. ft. and grow.'));
passes('text dated yesterday, when a run passes midnight', (f) => f.page(GCC, (p) => { p.title = 'New title'; p.updated = '2030-01-15'; }));
passes('related links only, date untouched', (f) => f.page(GCC, (p) => { p.related = ['/']; }));
passes('price on request', say('Rent and other terms are shared on request.'));
passes('project investment, not a price', say('The state reported a Rs 15,000 crore project.'));
passes('policy incentive', say('The policy offers rent assistance of up to Rs 50,000 per employee.'));
passes('homepage text', home(once('Find the right space', 'Find the right office or showroom')));
passes('homepage FAQ in text and schema', home((h) => h.replaceAll('across 16 storeys.', 'across 16 storeys. Ask for a floor plan.')));
passes('homepage title', (f) => { home((h) => h)(f); f.json(HOME_META, (m) => { m.title = 'Million Minds Tech City Ahmedabad | Offices'; }); });
passes('one new page', newPage());

const outside = ['api/verify-otp.mjs', 'scripts/seo-guard.mjs', 'scripts/generate-seo-pages.mjs', '.github/workflows/seo-agent.yml', 'vercel.json', 'netlify.toml',
  'supabase/schema.sql', 'docs/SEO_AGENT.md', 'docs/SEO_REVIEW.md', 'docs/SEO_SITE_CHECK.md', 'scripts/seo-site-test.mjs', 'CLAUDE.md', 'robots.txt', 'scripts/apply-seo.mjs', 'google123.html', 'styles/home.css', 'notes.txt', '.env'];
for (const file of outside) blocks(file, /not allowed to change/, (f) => f.text(file, (t) => `${t}\n#`));

blocks('page removed', /was removed or renamed/, (f) => f.json(CORE, (p) => p.splice(3, 1)));
blocks('page renamed', /was removed or renamed/, (f) => f.page(GCC, (p) => { p.route = '/gcc'; }));
blocks('primary keyword moved', /"primary_keyword" may not change/, (f) => f.page(GCC, (p) => { p.primary_keyword = 'x'; }));
blocks('file emptied', /not allowed to delete/, (f) => f.text(CORE, () => ''));
blocks('broken JSON', /not valid JSON/, (f) => f.text(CORE, (t) => t.slice(0, -5)));
blocks('two new pages', /2 pages were added/, (f) => { newPage()(f); newPage({ route: '/new-page-2' })(f); });
blocks('new page without a source', /at least one source/, newPage({ sources: [] }));
blocks('new page on a used address', /already in use|two pages/, newPage({ route: '/contact' }));
blocks('new page outside the site folder', /not a valid address/, newPage({ route: '/../api/x' }));
blocks('text changed, old date', /"updated" must be today/, (f) => f.page(GCC, (p) => { p.sections[0][1] = ['New']; }));
blocks('date only', /text did not/, (f) => f.page(GCC, (p) => { p.updated = TODAY; }));
blocks('date moved for a comma', /text did not/, (f) => f.page(GCC, (p) => { p.updated = TODAY; p.title += ','; }));
blocks('unknown field', /unknown field/, (f) => f.page(GCC, (p) => { p.script = 'x'; }));
blocks('HTML in page text', /HTML is not allowed/, say('<script>alert(1)</script>'));
blocks('rent', /rent or price/, say('Rent starts at ₹55 per sq. ft.'));
blocks('rent without a sign', /rent or price/, say('Expect 55 per sq ft per month.'));
blocks('RERA number', /RERA/, say('Registered as PR/GJ/AHMEDABAD/X/123.'));
blocks('company name', /company name/, say('Call Pikorua today.'));
blocks('claims to be official', /who we are/, say('This is the official website of the project.'));
blocks('partner wording', /who we are/, say('We are the authorised partner.'));
blocks('portal as source', /may not be used/, (f) => f.page(GCC, (p) => { p.sources = [['99acres', 'https://www.99acres.com/x']]; p.updated = TODAY; }));
blocks('link to the developer site', /may not be used/, (f) => f.page(GCC, (p) => { p.sources = [['Site', 'https://www.millionmindstechcity.com/']]; p.updated = TODAY; }));
blocks('source without an address', /needs a name and an https/, (f) => f.page(GCC, (p) => { p.sources = [['Something']]; p.updated = TODAY; }));
blocks('fact without a source', /needs an https source_url/, (f) => f.json(FACTS_FILE, (d) => d.facts.push({ claim: 'x', value: 'y', source_name: 'News', source_date: TODAY, status: 'z', source_url: '' })));
blocks('fact deleted', /was removed/, (f) => f.json(FACTS_FILE, (d) => d.facts.pop()));
blocks('frozen page', /still being measured/, say('New text.'), { frozen: [{ path: GCC, until: '2030-02-01' }] });
blocks('no log entry', /nothing was added/, say('New text.'), { log: '' });
blocks('page missing from the log', /is not named/, say('New text.'), { log: 'Something else' });
blocks('seven log entries', /the limit is 6/, () => {}, { log: Array.from({ length: 6 }, () => `### ${TODAY}: x`).join('\n') });
blocks('too many pages', /the limit is 12/, (f) => f.json(CORE, (pages) => pages.slice(0, 13).forEach((p) => { p.title += ' x'; p.updated = TODAY; })));

const homeBlocks = {
  'form field removed': ['name="website"', 'name="site"', /enquiry form/],
  'phone number': ['9904969298', '9999999999', /phone|enquiry form/],
  'pop-up delay': ['15000', '5000', /pop-up/],
  'pop-up wording': ['id="mg-send-otp" type="submit"', 'id="mg-send-otp" type="button"', /pop-up/],
  'privacy: new script': ['<section id="leasing"', '<script src="https://x.example/a.js"></script><section id="leasing"', /script/],
  'embedded page': ['<section id="leasing"', '<iframe src="/x"></iframe><section id="leasing"', /embedded/],
  'click handler': ['<h2 id="leasing-heading">', '<h2 id="leasing-heading" onclick="x()">', /click handler/],
  'style changed': ['id="mg-otp-gate-style">', 'id="mg-otp-gate-style">*{display:none}', /page head/],
  'noindex': ['content="index,follow', 'content="noindex,follow', /page head/],
  'canonical': ['rel="canonical" href="https://www.millionmindstechcity.in/"', 'rel="canonical" href="https://example.com/"', /page head/],
  'disclaimer removed': ['not the official developer website', 'the developer website', /disclaimer|who we are/],
  'section id removed': ['id="leasing"', 'id="offices"', /was removed/],
  'link to a portal': ['<a href="/million-minds-tech-city-amenities">', '<a href="https://www.magicbricks.com/x">', /link may not be added/],
  'fake reviews': ['"@type": "Place"', '"@type": "AggregateRating"', /schema is not allowed/],
};
for (const [label, [from, to, expected]] of Object.entries(homeBlocks)) blocks(`homepage: ${label}`, expected, home(once(from, to)));
blocks('homepage text without a date', /must be today/, (f) => f.text('index.html', once('Find the right space', 'Find space')));
blocks('homepage date only', /homepage did not/, home((h) => h));

flags('new source', /New source/, (f) => f.page(GCC, (p) => { p.sources = [['PIB', 'https://www.pib.gov.in/x']]; p.updated = TODAY; }));
flags('new figure', /New figure/, say('The policy targets 98.7% growth.'));
flags('company claim', /who has leased/, say('Example Corp has signed for two floors.'));

if (failures.length) {
  console.error(`[test-seo-guard] FAIL: ${failures.length} of ${count}\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`[test-seo-guard] PASS: ${count} cases`);
