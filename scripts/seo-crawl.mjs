// Crawls the built site from its files, the way Vercel serves them (clean
// addresses and the redirects in vercel.json). No server and no network needed.
//
//   node scripts/seo-crawl.mjs [folder]
//
// Follows every link from the home page, the sitemap and llms.txt. Checks broken
// links, anchors, images and files, titles, descriptions, canonicals, headings,
// schema, FAQs that visitors cannot see, and sitemap errors.

import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SITE } from './seo-agent-config.mjs';

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#x27': "'", ndash: '–', mdash: '—' };
const decode = (text) => text.replace(/&(#?\w+);/g, (whole, name) => entities[name] ?? whole);
const flat = (text) => decode(text.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

export function crawl(folder) {
  const root = resolve(folder);
  const read = (file) => (existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : '');
  const config = JSON.parse(read('vercel.json') || '{}');
  const redirects = new Map((config.redirects ?? []).filter((r) => !r.has).map((r) => [r.source, r.destination]));
  const isFile = (path) => {
    const file = resolve(root, `.${path}`);
    return file.startsWith(`${root}/`) && existsSync(file) && statSync(file).isFile();
  };
  /** { file } for a page or asset, { to } for a redirect, or null. */
  const open = (path) => {
    if (redirects.has(path)) return { to: redirects.get(path) };
    if (path !== '/' && path.endsWith('/')) return { to: path.replace(/\/+$/, '') };
    if (path.endsWith('.html') && isFile(path)) return { to: path.replace(/(?:\/index)?\.html$/, '') || '/' };
    for (const file of path === '/' ? ['/index.html'] : [`${path}.html`, `${path}/index.html`, path]) if (isFile(file)) return { file };
    return null;
  };

  const problems = new Set();
  const say = (where, text) => problems.add(`${where}: ${text}`);
  const pages = new Map();
  const queue = [];
  const seen = new Set();
  const add = (path) => {
    if (!seen.has(path)) {
      seen.add(path);
      queue.push(path);
    }
  };

  const sitemap = read('sitemap.xml');
  const entries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, block]) => ({ loc: block.match(/<loc>(.*?)<\/loc>/)?.[1] ?? '', lastmod: block.match(/<lastmod>(.*?)<\/lastmod>/)?.[1] ?? '' }));
  if (!/^<\?xml/.test(sitemap) || !entries.length) say('sitemap.xml', 'is empty or not XML');
  const listed = new Set();
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  for (const { loc, lastmod } of entries) {
    if (!loc.startsWith(`${SITE}/`)) {
      say('sitemap.xml', `wrong address ${loc}`);
      continue;
    }
    const path = loc.slice(SITE.length);
    if (listed.has(path)) say('sitemap.xml', `${path} is listed twice`);
    listed.add(path);
    if (!/^\d{4}-\d\d-\d\d$/.test(lastmod) || Number.isNaN(Date.parse(lastmod))) say('sitemap.xml', `${path} has a wrong date`);
    else if (lastmod > tomorrow) say('sitemap.xml', `${path} has a date in the future`);
    const target = open(path);
    if (!target) say('sitemap.xml', `${path} does not exist`);
    else if (target.to) say('sitemap.xml', `${path} is a redirect`);
    else add(path);
  }
  const robots = read('robots.txt');
  if (!robots.includes(`Sitemap: ${SITE}/sitemap.xml`)) say('robots.txt', 'does not name the sitemap');
  if (/^Disallow:\s*\/\s*$/im.test(robots)) say('robots.txt', 'blocks the whole site');
  for (const [, path] of read('llms.txt').matchAll(new RegExp(`${SITE.replaceAll('.', '\\.')}(/[^\\s)>\\]]*)`, 'g'))) if (!open(path)?.file) say('llms.txt', `${path} does not open`);
  add('/');

  const links = [];
  while (queue.length) {
    const path = queue.shift();
    const target = open(path);
    if (!target?.file?.endsWith('.html')) continue;
    const html = read(target.file);
    const body = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ');
    const noindex = /<meta[^>]+name="robots"[^>]+noindex/i.test(html);
    pages.set(path, { ids: new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])), noindex });

    const title = flat(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '');
    const description = html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i)?.[1] ?? '';
    const canonical = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]*)"/i)?.[1] ?? '';
    if (!title) say(path, 'no title');
    if (!noindex && !description) say(path, 'no description');
    if (!noindex && canonical !== `${SITE}${path}`) say(path, `canonical is ${canonical || 'missing'}`);
    if (listed.has(path) && noindex) say(path, 'is in the sitemap but hidden from Google');
    if (!listed.has(path) && !noindex) say(path, 'is missing from the sitemap');
    const h1 = [...body.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => flat(m[1]));
    if (h1.length !== 1 || !h1[0]) say(path, `${h1.length} main headings, should be 1`);
    if (/\b(?:undefined|NaN|\[object Object\])\b/.test(flat(body))) say(path, 'shows "undefined" to visitors');

    const visible = flat(body);
    const walk = (node) => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node || typeof node !== 'object') return;
      if (node['@type'] === 'Question') {
        const [q, a] = [flat(node.name ?? ''), flat(node.acceptedAnswer?.text ?? '')];
        if (!q || !a) say(path, 'an FAQ in the schema has no question or answer');
        else if (!visible.includes(q) || !visible.includes(a)) say(path, `an FAQ in the schema is not on the page: ${q}`);
      }
      Object.values(node).forEach(walk);
    };
    for (const [, json] of html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
      try {
        const data = JSON.parse(json);
        for (const item of Array.isArray(data) ? data : [data]) if (!/schema\.org/.test(item['@context'] ?? '') || !(item['@type'] || item['@graph'])) say(path, 'schema without a context or type');
        walk(data);
      } catch {
        say(path, 'schema is not valid JSON');
      }
    }

    const urls = [...body.matchAll(/<(a|area)\b[^>]*?\shref="([^"]*)"/gi)].map((m) => ['link', m[2]]);
    for (const m of html.matchAll(/<(?:img|script|source|iframe|video)\b[^>]*?\s(?:src|poster)="([^"]*)"/gi)) urls.push(['file', m[1]]);
    for (const m of html.matchAll(/<link\b[^>]*?\shref="([^"]*)"/gi)) urls.push(['file', m[1]]);
    for (const m of html.matchAll(/url\(['"]?([^'")]+)['"]?\)/gi)) urls.push(['file', m[1]]);
    for (const [kind, raw] of urls) {
      const value = decode(raw).trim();
      if (!value || value === 'undefined') {
        say(path, `a ${kind} goes nowhere ("${value}")`);
        continue;
      }
      if (/^(?:tel:|mailto:|data:)/i.test(value)) continue;
      let url;
      try {
        // Pages are served without a trailing slash, so ./x is relative to the folder above.
        url = new URL(value, `${SITE}${path}`);
      } catch {
        say(path, `not a web address: ${value}`);
        continue;
      }
      if (url.origin !== SITE) {
        if (url.protocol !== 'https:') say(path, `not a secure link: ${value}`);
        continue;
      }
      links.push([path, kind, decodeURIComponent(url.pathname), url.hash.slice(1)]);
      if (kind === 'link') add(url.pathname);
    }
  }

  const linked = new Set();
  for (const [from, kind, path, hash] of links) {
    const target = open(path);
    if (!target) say(from, `broken ${kind}: ${path}`);
    else if (target.to) say(from, `${kind} goes through a redirect: ${path}`);
    else if (hash && pages.has(path) && !pages.get(path).ids.has(hash)) say(from, `no such place on the page: ${path}#${hash}`);
    if (from !== path) linked.add(path);
  }
  for (const path of listed) if (path !== '/' && !linked.has(path)) say(path, 'no other page links to it');
  for (const [from, to] of redirects) if (!open(to)?.file) say('vercel.json', `the redirect from ${from} goes to a missing page`);

  return { problems: [...problems].sort(), sitemap: [...listed], pages: pages.size, links: links.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = crawl(process.argv[2] ?? '.');
  for (const problem of result.problems) console.error(`  ${problem}`);
  console.log(`[seo-crawl] ${result.pages} pages, ${result.links} links, ${result.problems.length} problem(s)`);
  process.exitCode = result.problems.length ? 1 : 0;
}
