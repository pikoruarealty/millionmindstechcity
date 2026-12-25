// Tests scripts/analytics.js without a browser or network.
//   node scripts/test-seo-analytics.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { CONTACT_EVENTS, LEAD_EVENT, LEAD_SOURCE_PARAM } from './seo-agent-config.mjs';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const code = read('scripts/analytics.js');

/** Runs the script on a pretend page; returns what it queued for Google and ways to act on the page. */
function open({ host = 'www.millionmindstechcity.in', forms = true, alreadySent = false } = {}) {
  const added = [];
  const onClick = [];
  const onFinished = [];
  const onAccepted = [];
  let notify = null;
  const complete = { hidden: !alreadySent };
  const nodes = forms ? { contactForm: { addEventListener: (name, fn) => name === 'mg-contact-submission-finished' && onFinished.push(fn) }, contactComplete: complete } : {};
  const document = {
    createElement: () => ({}),
    head: { appendChild: (node) => added.push(node.src) },
    addEventListener: (name, fn) => ({ click: onClick, 'mg-enquiry-accepted': onAccepted })[name]?.push(fn),
    getElementById: (id) => nodes[id] ?? null,
  };
  class MutationObserver {
    constructor(fn) { this.fn = fn; }
    observe() { notify = this.fn; }
    disconnect() { notify = null; }
  }
  const window = { location: { hostname: host }, MutationObserver };
  vm.runInNewContext(code, { window, document, MutationObserver });
  const all = () => Array.from(window.mmAnalytics ?? [], (args) => JSON.parse(JSON.stringify(Array.from(args))));
  return {
    added,
    all,
    events: () => all().filter(([kind]) => kind === 'event').map(([, ...rest]) => rest),
    click: (href) => onClick.forEach((fn) => fn({ target: { closest: () => (href.startsWith('tel:') ? {} : null) } })),
    finish: (accepted) => {
      onFinished.forEach((fn) => fn({ detail: accepted }));
      if (accepted) { complete.hidden = false; notify?.(); }
    },
    // The form's script announces it on every page; only the homepage has the message.
    verifyPopup: () => { complete.hidden = false; notify?.(); onAccepted.forEach((fn) => fn()); },
    change: () => notify?.(),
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
  'counts an accepted contact form once'() {
    const page = open();
    page.finish(true);
    page.change();
    assert.deepEqual(page.events(), [lead('contact_form')]);
  },
  'does not count a refused enquiry, then counts the retry'() {
    const page = open();
    page.finish(false);
    assert.deepEqual(page.events(), []);
    page.finish(true);
    assert.deepEqual(page.events(), [lead('contact_form')]);
  },
  'counts a verified pop-up'() {
    const page = open();
    page.verifyPopup();
    assert.deepEqual(page.events(), [lead('popup')]);
  },
  'counts a verified enquiry once on a page without the homepage form'() {
    const page = open({ forms: false });
    assert.deepEqual(page.events(), []);
    page.verifyPopup();
    assert.deepEqual(page.events(), [lead('popup')]);
  },
  'a refused contact form followed by the pop-up counts as the pop-up'() {
    const page = open();
    page.finish(false);
    page.change();
    assert.deepEqual(page.events(), []);
    page.verifyPopup();
    assert.deepEqual(page.events(), [lead('popup')]);
  },
  'does not count a returning visitor who enquired before'() {
    const page = open({ alreadySent: true });
    page.change();
    assert.deepEqual(page.events(), []);
  },
  'counts phone taps, not other links, also on pages without a form'() {
    const page = open({ forms: false });
    page.click('/contact');
    page.click('tel:+910000000000');
    assert.deepEqual(page.events(), [CONTACT_EVENTS]);
  },
  'the homepage still gives the signals this script listens for'() {
    const html = read('index.html');
    assert.match(html, /id="contactForm"/);
    assert.match(html, /id="contactComplete"[^>]*\bhidden\b/);
    assert.match(html, /contactForm\.dispatchEvent\(new CustomEvent\('mg-contact-submission-finished', \{ detail: accepted \}\)\)/);
    assert.match(html, /document\.dispatchEvent\(new CustomEvent\("mg-enquiry-accepted"\)\)/);
    assert.match(html, /function rememberLead\(\) \{[^}]*\{[^}]*\}[^}]*\{\}\s*showSubmittedEnquiry\(\);/);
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
