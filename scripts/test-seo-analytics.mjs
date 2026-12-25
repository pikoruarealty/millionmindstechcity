// Tests scripts/analytics.js without a browser or network.
//   node scripts/test-seo-analytics.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { CONTACT_EVENTS, LEAD_EVENT, LEAD_SOURCE_PARAM } from './seo-agent-config.mjs';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const code = read('scripts/analytics.js');

/** Runs the script on a pretend page; returns what it queued for Google and ways to act on the page. */
function open({ host = 'www.millionmindstechcity.in' } = {}) {
  const added = [];
  const listeners = { click: [], 'mg-enquiry-accepted': [] };
  const document = {
    createElement: () => ({}),
    head: { appendChild: (node) => added.push(node.src) },
    addEventListener: (name, fn) => listeners[name].push(fn),
  };
  const window = { location: { hostname: host } };
  vm.runInNewContext(code, { window, document });
  const all = () => Array.from(window.mmAnalytics ?? [], (args) => JSON.parse(JSON.stringify(Array.from(args))));
  return {
    added,
    all,
    events: () => all().filter(([kind]) => kind === 'event').map(([, ...rest]) => rest),
    click: (href) => listeners.click.forEach((fn) => fn({ target: { closest: () => (href.startsWith('tel:') ? {} : null) } })),
    accept: (source, counted) => listeners['mg-enquiry-accepted'].forEach((fn) => fn({ detail: { source, counted } })),
  };
}

const lead = (source) => [LEAD_EVENT, { [LEAD_SOURCE_PARAM]: source }];
const tests = {
  'loads one Google tag, with this site\'s ID'() {
    assert.deepEqual(open().added, ['https://www.googletagmanager.com/gtag/js?id=G-8TKPR20FTL&l=mmAnalytics']);
  },
  'does nothing on test builds and local copies'() {
    for (const host of ['localhost', 'millionmindstechcity-git-x.vercel.app', '']) {
      const page = open({ host });
      assert.deepEqual([page.added, page.all()], [[], []]);
    }
  },
  'advertising is off and consent comes before the first page view'() {
    const queue = open().all();
    assert.deepEqual(queue.map(([kind]) => kind), ['consent', 'consent', 'js', 'config']);
    for (const [, , value] of queue.slice(0, 2)) assert.deepEqual([value.ad_storage, value.ad_user_data, value.ad_personalization], ['denied', 'denied', 'denied']);
    assert.equal(queue[1][2].analytics_storage, 'denied');
    assert.equal(queue[1][2].region.length, 32);
    assert.equal(queue[3][2].allow_google_signals, false);
  },
  'counts an accepted enquiry when the server did not'() {
    for (const source of ['popup', 'contact_form']) {
      const page = open();
      assert.deepEqual(page.events(), []);
      page.accept(source, false);
      assert.deepEqual(page.events(), [lead(source)]);
    }
  },
  'does not count an enquiry twice when the server counted it'() {
    const page = open();
    page.accept('popup', true);
    assert.deepEqual(page.events(), []);
  },
  'counts phone taps, not other links'() {
    const page = open();
    page.click('/contact');
    page.click('tel:+910000000000');
    assert.deepEqual(page.events(), [CONTACT_EVENTS]);
  },
  'the homepage still gives the signals this script listens for'() {
    const html = read('index.html');
    assert.match(html, /\{ detail: accepted && \{ counted: counted \} \}/);
    assert.match(html, /new CustomEvent\("mg-enquiry-accepted", \{ detail: \{ source: source, counted: counted === true \} \}\)/);
    assert.match(html, /rememberLead\("contact_form", event\.detail\.counted\)/);
    assert.match(html, /rememberLead\("popup", result\.counted\)/);
  },
  'every kind of page loads the script and the security header allows Google'() {
    for (const file of ['index.html', 'office-space-ahmedabad.html', 'blog/index.html', 'privacy-policy.html', '404.html'])
      assert.equal(read(file).split('<script src="/scripts/analytics.js" defer></script>').length, 2, file);
    const policy = read('vercel.json').match(/"Content-Security-Policy", "value": "([^"]+)"/)[1];
    for (const rule of ['script-src', 'connect-src', 'img-src']) assert.match(policy, new RegExp(`${rule} [^;]*googletagmanager\\.com`));
    assert.match(policy, /connect-src [^;]*google-analytics\.com/);
    assert.match(read('privacy-policy.html'), /Google Analytics/);
  },
};

let failed = 0;
for (const [name, test] of Object.entries(tests)) {
  try { test(); } catch (error) { failed++; console.error(`FAIL ${name}\n  ${error.message}`); }
}
console.log(`[test-seo-analytics] ${Object.keys(tests).length - failed} of ${Object.keys(tests).length} passed`);
process.exitCode = failed ? 1 : 0;
