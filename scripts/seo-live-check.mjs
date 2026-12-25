// After a merge: waits until Vercel serves the new pages, then checks them.
//   node scripts/seo-live-check.mjs <commit before> [--minutes 15] [--indexnow]
//
// Run it from a checkout of the commit that should be live. Fails when a changed
// page does not appear, does not load, or lost its enquiry form.
// --indexnow then tells Bing and Copilot about the changed pages.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { PRIORITY_PAGES, SITE } from './seo-agent-config.mjs';

const args = process.argv.slice(2);
const base = args[0];
if (!/^[0-9a-f]{7,40}$/.test(base ?? '')) {
  console.error('usage: node scripts/seo-live-check.mjs <commit before> [--minutes 15] [--indexnow]');
  process.exit(2);
}
const minutes = Number(args[args.indexOf('--minutes') + 1]) || 15;
const pathOf = (file) => `/${file.replace(/(?:(?:^|\/)index)?\.html$/, '')}`;
const fileOf = (path) => (path === '/' ? 'index.html' : [`${path.slice(1)}.html`, `${path.slice(1)}/index.html`].find((f) => existsSync(f)));

async function get(path) {
  try {
    // The extra word skips caches between us and Vercel.
    const response = await fetch(`${SITE}${path}?check=${Date.now()}`, { signal: AbortSignal.timeout(30_000), redirect: 'manual' });
    return { status: response.status, text: await response.text() };
  } catch {
    return { status: 0, text: '' };
  }
}

const changed = execFileSync('git', ['diff', '--name-only', '--diff-filter=d', base, 'HEAD'], { encoding: 'utf8' })
  .split('\n').filter((file) => file.endsWith('.html') && !/^google/.test(file) && file !== '404.html').map(pathOf);
const end = Date.now() + minutes * 60_000;
let waiting = [...changed];
while (waiting.length) {
  const results = await Promise.all(waiting.map(async (path) => ((await get(path)).text === readFileSync(fileOf(path), 'utf8') ? null : path)));
  waiting = results.filter(Boolean);
  if (!waiting.length || Date.now() > end) break;
  await new Promise((resolve) => setTimeout(resolve, 15_000));
}

const problems = waiting.map((path) => `${path} does not show the new version`);
const pages = [...new Set(['/', ...changed, ...PRIORITY_PAGES])];
await Promise.all(
  pages.map(async (path) => {
    let page = await get(path);
    if (page.status !== 200) page = await get(path);
    if (page.status !== 200) problems.push(`${path} answered ${page.status || 'nothing'}`);
    else if (path === '/' && !(page.text.includes('id="contactForm"') && page.text.includes('id="mg-otp-gate"'))) problems.push('the home page has no enquiry form');
    else if (path !== '/' && !page.text.includes('/#contact')) problems.push(`${path} has no enquiry button`);
  }),
);
const sitemap = await get('/sitemap.xml');
if (sitemap.status !== 200 || !sitemap.text.includes(`<loc>${SITE}/</loc>`)) problems.push('the sitemap does not load');

if (problems.length) {
  console.error(`[live-check] FAIL\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`[live-check] PASS: ${changed.length} changed page(s) are live and ${pages.length} pages load`);

if (args.includes('--indexnow') && changed.length) {
  const key = readdirSync('.').map((f) => f.match(/^([0-9a-f]{32})\.txt$/)?.[1]).find(Boolean);
  try {
    const response = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: new URL(SITE).host, key, keyLocation: `${SITE}/${key}.txt`, urlList: changed.map((path) => `${SITE}${path}`) }),
      signal: AbortSignal.timeout(30_000),
    });
    console.log(`[live-check] told Bing about ${changed.length} page(s): HTTP ${response.status}`);
  } catch {
    console.log('[live-check] Bing could not be told this time; it will find the pages through the sitemap');
  }
}
