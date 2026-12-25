// Uses the live website like a visitor, in a real browser: opens pages on a phone and
// a computer, clicks menus and links, waits for the enquiry pop-up, and sends both
// enquiry forms.
//   node scripts/seo-site-test.mjs [--base <commit before>] [--site <address>] [--out <folder>]
//
// It never creates an enquiry, SMS or email: the browser's messages to /api/ and to
// Google are caught and answered here. The real enquiry service only gets empty forms,
// which it must refuse politely; that shows it is running and has its settings.
// With --base, the pages changed since that commit are opened too.
// Writes result.json and pictures to the folder. Exits 1 when something fails twice.
// Needs Chrome (GitHub's computers have it; elsewhere set CHROME_PATH).

import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PRIORITY_PAGES, RUN_DIR, SITE } from './seo-agent-config.mjs';

const option = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : '');
const site = (option('--site') || SITE).replace(/\/$/, '');
const out = option('--out') || join(RUN_DIR, 'site');
const base = option('--base');
if (base && !/^[0-9a-f]{7,40}$/.test(base)) throw new Error('--base must be a commit');
const isLive = site === SITE;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
mkdirSync(out, { recursive: true });

const PHONE = { name: 'phone', width: 390, height: 844, mobile: true };
const COMPUTER = { name: 'computer', width: 1366, height: 850, mobile: false };
const INNER = '/million-minds-tech-city-office-space';
const changed = !base ? [] : execFileSync('git', ['diff', '--name-only', '--diff-filter=d', base, 'HEAD'], { encoding: 'utf8' })
  .split('\n').filter((file) => file.endsWith('.html') && !/^google/.test(file) && file !== '404.html')
  .map((file) => `/${file.replace(/(?:(?:^|\/)index)?\.html$/, '')}`);
// A change to the shared design touches every page; twelve show it well enough.
const looked = [...new Set([...changed.slice(0, 12), '/', INNER, '/contact'])];

// --- The browser -----------------------------------------------------------------
const chrome = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((path) => path && existsSync(path));
if (!chrome) throw new Error('Chrome was not found. Set CHROME_PATH.');
const profile = mkdtempSync(join(tmpdir(), 'visitor-'));
const browser = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  ...(process.env.CI ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const address = await new Promise((resolve, reject) => {
  let text = '';
  const timer = setTimeout(() => reject(new Error('Chrome did not start')), 30_000);
  browser.stderr.on('data', (data) => {
    text += data;
    const found = text.match(/DevTools listening on (ws:\S+)/)?.[1];
    if (found) { clearTimeout(timer); resolve(found); }
  });
  browser.on('exit', () => reject(new Error(`Chrome stopped: ${text.slice(-300)}`)));
});
const socket = new WebSocket(address);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = () => reject(new Error('Chrome does not answer')); });
let counter = 0;
const waiting = new Map();
const listeners = new Map();
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const { resolve, reject } = waiting.get(message.id);
    waiting.delete(message.id);
    if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
  } else listeners.get(message.sessionId)?.(message);
};
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  waiting.set(++counter, { resolve, reject });
  socket.send(JSON.stringify({ id: counter, method, params, sessionId }));
});

/** One new visitor: nothing remembered from other visits. */
async function visitor(device) {
  const { browserContextId } = await send('Target.createBrowserContext');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId, width: device.width, height: device.height });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const cdp = (method, params) => send(method, params, sessionId);
  const me = { device, sent: [], faults: [] };
  let status = 0;
  let loaded = () => {};
  listeners.set(sessionId, ({ method, params }) => {
    if (method === 'Page.loadEventFired') loaded();
    if (method === 'Runtime.exceptionThrown') me.faults.push(`script error: ${(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text).split('\n')[0]}`);
    if (method === 'Network.responseReceived') {
      if (params.type === 'Document' && params.frameId === targetId) status = params.response.status;
      if (params.response.status >= 400) me.faults.push(`${params.response.url} answered ${params.response.status}`);
    }
    if (method === 'Fetch.requestPaused') {
      const { requestId, request } = params;
      const path = new URL(request.url).pathname;
      if (!path.startsWith('/api/')) return void cdp('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }).catch(() => {});
      me.sent.push({ path, body: JSON.parse(request.postData || '{}') });
      const answer = { ok: true, ...(path.endsWith('request-otp') ? { challenge: 'visitor-test', expiresIn: 300 } : { counted: true }) };
      cdp('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'application/json' }], body: Buffer.from(JSON.stringify(answer)).toString('base64') }).catch(() => {});
    }
  });
  await Promise.all([
    cdp('Page.enable'), cdp('Runtime.enable'), cdp('Network.enable'),
    cdp('Fetch.enable', { patterns: ['*/api/*', '*googletagmanager.com/*', '*google-analytics.com/*'].map((urlPattern) => ({ urlPattern })) }),
    cdp('Emulation.setDeviceMetricsOverride', { width: device.width, height: device.height, deviceScaleFactor: 1, mobile: device.mobile }),
    cdp('Emulation.setFocusEmulationEnabled', { enabled: true }),
    device.mobile && cdp('Emulation.setTouchEmulationEnabled', { enabled: true }),
  ]);
  me.run = async (expression) => {
    const { result, exceptionDetails } = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  me.until = async (what, expression, seconds = 10) => {
    const end = Date.now() + seconds * 1000;
    for (;;) {
      if (await me.run(expression).catch(() => false)) return;
      if (Date.now() > end) throw new Error(`${what} did not happen within ${seconds} seconds`);
      await sleep(200);
    }
  };
  me.open = async (path) => {
    status = 0;
    const done = new Promise((resolve) => { loaded = resolve; });
    const { errorText } = await cdp('Page.navigate', { url: `${site}${path}` });
    if (errorText) throw new Error(`${path} does not open (${errorText})`);
    await Promise.race([done, sleep(30_000).then(() => { throw new Error(`${path} did not finish loading in 30 seconds`); })]);
    if (status !== 200) throw new Error(`${path} answered ${status || 'nothing'}`);
  };
  // A real click in the middle of the thing, and only if nothing covers it.
  me.click = async (selector) => {
    const find = `(() => { const e = [...document.querySelectorAll(${JSON.stringify(selector)})].find((x) => x.getClientRects().length); if (!e) return null;
      e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
      const top = document.elementFromPoint(x, y); return { x, y, free: !!top && (e.contains(top) || top.contains(e)) }; })()`;
    let spot;
    for (let i = 0; i < 20; i += 1) {
      const before = spot;
      spot = await me.run(find);
      if (spot?.free && before && Math.abs(before.y - spot.y) < 1 && Math.abs(before.x - spot.x) < 1) break;
      await sleep(150);
    }
    if (!spot) throw new Error(`"${selector}" is not visible`);
    if (!spot.free) throw new Error(`"${selector}" cannot be clicked: something covers it`);
    for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x: spot.x, y: spot.y, button: 'left', clickCount: 1 });
  };
  me.type = async (selector, text) => { await me.click(selector); await cdp('Input.insertText', { text }); };
  me.choose = (selector, value) => me.run(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); e.value = ${JSON.stringify(value)}; e.dispatchEvent(new Event('change', { bubbles: true })); if (e.value !== ${JSON.stringify(value)}) throw new Error('no such choice'); })()`);
  me.picture = async (name) => {
    const { data } = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 70 });
    writeFileSync(join(out, `${name}.jpg`), Buffer.from(data, 'base64'));
  };
  me.noFaults = () => { if (me.faults.length) throw new Error([...new Set(me.faults)].slice(0, 5).join('; ')); };
  me.leave = async () => { listeners.delete(sessionId); await send('Target.disposeBrowserContext', { browserContextId }).catch(() => {}); };
  return me;
}

// --- What a visitor does ---------------------------------------------------------
const GATE = `(() => { const g = document.getElementById('mg-otp-gate'); return !!g && !g.hidden && g.getClientRects().length > 0; })()`;
const same = (got, wanted, what) => { for (const [key, value] of Object.entries(wanted)) if (got?.[key] !== value) throw new Error(`${what}: "${key}" was sent as "${got?.[key]}", not "${value}"`); };
const name = (path) => path.slice(1).replaceAll('/', '_') || 'home';

async function popupOnHome(v) {
  await v.open('/');
  const start = Date.now();
  await v.until('the enquiry pop-up on the home page', GATE, 25);
  if (Date.now() - start < 10_000) throw new Error('the pop-up came long before 15 seconds');
  await sleep(700);
  await v.picture('popup-home-phone');
  await v.choose('#mg-details-form [name=requirement]', 'Office Space');
  await v.choose('#mg-details-form [name=budget]', 'Rs 10 Cr+');
  await v.type('#mg-details-form [name=first_name]', 'TEST');
  await v.type('#mg-details-form [name=last_name]', 'Visitor');
  await v.type('#mg-details-form [name=email]', 'visitor@example.com');
  await v.type('#mg-details-form [name=phone]', '9999999999');
  await v.click('#mg-send-otp');
  await v.until('the step for the SMS code', `!document.getElementById('mg-otp-step').hidden`);
  await v.type('#mg-otp-form [name=otp]', '123456');
  await v.click('#mg-verify-otp');
  await v.until('the thank-you message', `!document.getElementById('mg-success-step').hidden`);
  await sleep(500);
  await v.picture('popup-thanks-phone');
  same(v.sent[0]?.body, { requirement: 'Office Space', budget: 'Rs 10 Cr+', first_name: 'TEST', last_name: 'Visitor', email: 'visitor@example.com', phone: '9999999999', website: '' }, 'the pop-up');
  same(v.sent[1]?.body, { challenge: 'visitor-test', otp: '123456' }, 'the SMS code');
  await v.click('#mg-finish');
  await v.until('closing the pop-up', `!${GATE} && !document.body.classList.contains('mg-locked')`);
  v.noFaults();
}

async function cardOnInnerPage(v) {
  await v.open(INNER);
  await v.until('the small enquiry card', `(() => { const c = document.getElementById('mg-enquiry-card'); return !!c && !c.hidden; })()`, 25);
  await sleep(500);
  await v.picture('card-inner-phone');
  await v.click('#mg-card-open');
  await v.until('opening the form from the card', GATE);
  await sleep(700);
  await v.picture('card-form-phone');
  await v.click('#mg-continue-browsing');
  await v.until('closing the form', `!${GATE}`);
  await v.open('/office-space-ahmedabad');
  await sleep(2500);
  if (await v.run(`!!document.querySelector('#mg-enquiry-card:not([hidden])') || ${GATE}`)) throw new Error('the card came back after the visitor closed it');
  v.noFaults();
}

async function contactForm(v) {
  await v.open('/contact');
  await v.click('a[href="/#contact"]');
  await v.until('the contact form after clicking the enquiry button', `location.pathname === '/' && !!document.querySelector('#contactForm')?.getClientRects().length`);
  await v.type('#fname', 'TEST Visitor');
  await v.type('#phone', '+91 99999 99999');
  await v.type('#email', 'visitor@example.com');
  await v.choose('#interest', 'office');
  await v.type('#message', 'Test');
  await v.picture('contact-form-computer');
  await v.click('#contactForm .form-submit');
  await v.until('the thank-you message of the contact form', `(() => { const c = document.getElementById('contactComplete'); return !c.hidden && c.getClientRects().length > 0; })()`);
  await v.picture('contact-thanks-computer');
  same(v.sent[0]?.body, { fname: 'TEST Visitor', email: 'visitor@example.com', interest: 'office', message: 'Test', website: '' }, 'the contact form');
  if (v.sent[0].path !== '/api/submit-lead') throw new Error('the contact form was sent to the wrong address');
  v.noFaults();
}

async function menuOnPhone(v) {
  await v.open('/');
  if (!(await v.run(`!!document.querySelector('a[href^="tel:+91"]')`))) throw new Error('the home page has no phone number to tap');
  await v.click('#hamburger');
  await v.until('opening the menu', `document.getElementById('hamburger').getAttribute('aria-expanded') === 'true'`);
  await sleep(600);
  await v.picture('menu-phone');
  await v.click('#navLinks details summary');
  await v.click('#navLinks .nav-dropdown a[href="/m-one-million-minds-tech-city"]');
  await v.until('the M One page after clicking it in the menu', `location.pathname === '/m-one-million-minds-tech-city' && document.readyState === 'complete' && !!document.querySelector('h1')`, 15);
  v.noFaults();
}

const look = (path) => async (v) => {
  await v.open(path);
  await v.picture(`${name(path)}-${v.device.name}-1`);
  // Scroll to the end like a reader, so pictures that load late are loaded too.
  const screens = await v.run(`Math.ceil(document.documentElement.scrollHeight / innerHeight)`);
  for (let i = 1; i < screens; i += 1) {
    await v.run(`scrollTo({ top: ${i} * innerHeight, behavior: 'instant' })`);
    await sleep(120);
    if (changed.includes(path) && i <= 5) { await sleep(500); await v.picture(`${name(path)}-${v.device.name}-${i + 1}`); }
  }
  await v.until(`all pictures on ${path}`, `[...document.images].filter((i) => i.getClientRects().length).every((i) => i.complete && i.naturalWidth > 0)`, 15);
  const seen = await v.run(`({ h1: [...document.querySelectorAll('h1')].filter((h) => h.innerText.trim() && h.getClientRects().length).length, words: document.body.innerText.split(/\\s+/).length, wide: document.documentElement.scrollWidth - document.documentElement.clientWidth })`);
  if (seen.h1 !== 1) throw new Error(`${path} shows ${seen.h1} main headings instead of 1`);
  if (seen.words < 120) throw new Error(`${path} is almost empty`);
  if (seen.wide > 2) throw new Error(`${path} is wider than the screen on a ${v.device.name}`);
  v.noFaults();
};

async function service() {
  await Promise.all(['request-otp', 'verify-otp', 'submit-lead'].map(async (end) => {
    const response = await fetch(`${site}/api/${end}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: site }, body: '{}', signal: AbortSignal.timeout(20_000) });
    const answer = await response.json().catch(() => ({}));
    if (response.status !== 400 || !answer.error) throw new Error(`the enquiry service /api/${end} answered ${response.status} to an empty form; it should refuse it with 400`);
  }));
}

async function addresses() {
  const short = await fetch(`https://${new URL(SITE).host.replace('www.', '')}/contact`, { redirect: 'manual', signal: AbortSignal.timeout(20_000) });
  if (short.status !== 308 || short.headers.get('location') !== `${SITE}/contact`) throw new Error('the address without www does not lead to the website');
  const pages = await Promise.all(PRIORITY_PAGES.map(async (path) => [path, (await fetch(`${SITE}${path}`, { signal: AbortSignal.timeout(20_000) })).status]));
  const bad = pages.filter(([, status]) => status !== 200);
  if (bad.length) throw new Error(bad.map(([path, status]) => `${path} answered ${status}`).join('; '));
}

const checks = [
  ['Pop-up on the home page: appears, can be filled in, SMS code step, thank-you, closes', popupOnHome, PHONE],
  ['Small enquiry card on other pages: appears, opens the form, stays closed after X', cardOnInnerPage, PHONE],
  ['Contact form: button leads to it, can be filled in, sends the right details, thank-you', contactForm, COMPUTER],
  ['Menu on a phone: opens and leads to a page; the phone number is a link', menuOnPhone, PHONE],
  ...looked.flatMap((path) => [PHONE, COMPUTER].map((device) => [`Page ${path} on a ${device.name}: loads, heading, pictures, fits the screen, no script errors`, look(path), device])),
  ...(isLive ? [['Enquiry service is running and refuses empty forms', service], ['The most important pages load, and the address without www works', addresses]] : []),
];

async function perform([label, check, device]) {
  const v = device && (await visitor(device));
  try {
    await Promise.race([check(v), sleep(90_000).then(() => { throw new Error('took longer than 90 seconds'); })]);
    return { check: label, ok: true };
  } catch (error) {
    if (v) await v.picture(`failed-${checks.findIndex(([l]) => l === label) + 1}`).catch(() => {});
    return { check: label, ok: false, problem: error.message.split('\n')[0].slice(0, 400) };
  } finally {
    await v?.leave();
  }
}

/** A few at a time, so a small computer is not overloaded and timings stay fair. */
async function performAll(list) {
  const results = [];
  const queue = [...list.entries()];
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) results[next[0]] = await perform(next[1]);
  }));
  return results;
}

let results = [];
try {
  results = await performAll(checks);
  const failed = results.flatMap((result, i) => (result.ok ? [] : [i]));
  if (failed.length) {
    console.log(`[site-test] trying ${failed.length} check(s) again:\n  ${failed.map((i) => results[i].problem).join('\n  ')}`);
    await sleep(10_000);
    const second = await performAll(failed.map((i) => checks[i]));
    failed.forEach((i, n) => { results[i] = second[n]; });
  }
} finally {
  browser.removeAllListeners('exit');
  const gone = new Promise((resolve) => browser.once('exit', resolve));
  browser.kill();
  await Promise.race([gone, sleep(5000)]);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
const ok = results.length > 0 && results.every((result) => result.ok);
writeFileSync(join(out, 'result.json'), `${JSON.stringify({ ok, site, changedPages: changed, checks: results }, null, 2)}\n`);
for (const { check, ok: good, problem } of results) console.log(`[site-test] ${good ? 'pass' : 'FAIL'}  ${check}${good ? '' : `\n            ${problem}`}`);
console.log(`[site-test] ${ok ? 'PASS' : 'FAIL'}: ${results.filter((r) => r.ok).length} of ${results.length} checks`);
process.exit(ok ? 0 : 1);
