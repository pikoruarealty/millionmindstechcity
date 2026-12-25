// Blocks changes the weekly SEO agent is not allowed to make (docs/SEO_AGENT.md).
//
//   node scripts/seo-guard.mjs        run from the repository root
//
// Compares the working tree with HEAD. Fails when:
//   - a file outside the allow-list in seo-agent-config.mjs was touched;
//   - a page disappeared, changed its address, or more than one page was added;
//   - the homepage's form, pop-up, phone number, scripts or styles changed;
//   - partner, "independent" or "official website" wording changed;
//   - a rent, a price, a RERA number, our company name or a portal source was added;
//   - an "Updated" date moved without a real change, or did not move with one;
//   - the change log is missing an entry, or too much changed at once.
// Writes .seo-run/review-notes.md: things the reviewer has to look at.
//
// The workflow compares scripts/ with a copy taken before Claude started.
// Tests: node scripts/test-seo-guard.mjs

import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as config from './seo-agent-config.mjs';

const {
  BANNED, BANNED_SCHEMA, BANNED_SOURCES, FACTS_FILE, FIXED_FIELDS, GENERATED, HOME_META, IDENTITY, LOG_FILE,
  MAX_LOG_ENTRIES, MAX_NEW_PAGES, MAX_PAGES_CHANGED, NO_LINK_HOSTS, PAGE_FIELDS, PAGE_FILES, RUN_DIR, SOURCES,
} = config;

const DAY = 86_400_000;
/** What a visitor or Google reads. Only a change here may move the "Updated" date. */
const CONTENT_FIELDS = ['title', 'desc', 'eyebrow', 'h1', 'intro', 'facts', 'table', 'sections', 'faqs', 'sources'];
const REQUIRED = ['route', 'title', 'desc', 'eyebrow', 'h1', 'intro', 'facts', 'sections', 'faqs', 'related', 'sources', 'updated', 'primary_keyword', 'search_intent'];
const ROUTE = /^\/(?:(?:blog|localities)\/)?[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RERA = /\b(?:PR|MAA|CAA|RAA|AG)\s?\/\s?GJ\s?\//i;
const MONEY = /(?:₹|\bRs\.?|\bINR)\s?\d/i;
const RATE = /\d\s*(?:\/-)?\s*(?:\/|per|a)\s*(?:sq\.?\s*(?:ft|feet|m|yd)|seat|desk)[.\s]*(?:(?:\/|per|a)\s*month|pm\b)|\bpsf\b/i;
const PRICE_WORDS = /\b(?:rent(?:al|s|als)?|pric(?:e|es|ed|ing)|rates?|lease|deposit|maintenance|per (?:sq|seat|month|desk))\b/i;
const POLICY_WORDS = /\b(?:policy|subsid\w+|incentives?|assistance|reimburse\w*|grant)\b/i;

const strings = (value) =>
  typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
const sentences = (text) => text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
const htmlText = (html) => html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '\n').replace(/<[^>]+>/g, '\n');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const plain = (value) => JSON.stringify(value ?? null).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const matches = (text, pattern) => [...text.matchAll(pattern)].map((m) => m[0]).sort();

/** Items of `after` that are not in `before`, counting repeats. */
function added(before, after) {
  const left = new Map();
  for (const item of before) left.set(item, (left.get(item) ?? 0) + 1);
  return after.filter((item) => {
    const n = left.get(item) ?? 0;
    if (n) left.set(item, n - 1);
    return !n;
  });
}

function host(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' ? u.hostname : null;
  } catch {
    return null;
  }
}

/** The homepage without the parts the agent may edit: what is left must not change. */
function fixedParts(html) {
  const contact = html.search(/<section id="contact"/);
  const bodyAt = html.search(/<body\b/);
  const head = html
    .slice(0, bodyAt)
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta (?:name|property)="(?:description|(?:og|twitter):(?:title|description))" content="[^"]*"\s*\/?>/gi, '')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/gi, '')
    .replace(/\s+/g, ' ');
  const middle = contact > 0 ? html.slice(bodyAt, contact) : html.slice(bodyAt);
  const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)].map((m) => m[1].trim());
  return {
    'the page head (scripts, styles, tags)': head,
    'the enquiry form, footer, pop-up or scripts': contact > 0 ? html.slice(contact) : '',
    'the menu': html.match(/<header\b[\s\S]*?<\/header>/i)?.[0] ?? '',
    'a script, form, button or embedded item': matches(middle, /<\/?(?:script|iframe|object|embed|form|input|button|select|textarea|dialog|base|link|meta|style|svg)\b[^>]*>/gi),
    'the disclaimer': matches(middle, /<p class="seo-disclaimer">[\s\S]*?<\/p>/g),
    'a phone, email or WhatsApp link': matches(html, /(?:tel:|mailto:|wa\.me|api\.whatsapp)[^"'\s]*/gi),
    'a click handler': matches(html, /\son[a-z]+\s*=/gi).concat(matches(html, /javascript:/gi)),
    'the organisation or website schema': schemas.filter((json) => /^\{\s*"@context"[^{[]*"@type"\s*:\s*"(?:Organization|WebSite)"/.test(json)),
  };
}

/**
 * before(file) and after(file) return the text, or '' when there is no such file.
 * changed lists the files that differ. Returns problems, notes and changed routes.
 */
export function guard({ before, after, changed, today, frozen = config.FROZEN_PAGES }) {
  const problems = [];
  const notes = [];
  const recent = [today, new Date(Date.parse(today) - DAY).toISOString().slice(0, 10)]; // a run can pass midnight
  const json = (read, file, fallback) => {
    const text = read(file);
    if (!text) return fallback;
    try {
      return JSON.parse(text);
    } catch {
      problems.push(`not valid JSON: ${file}`);
      return fallback;
    }
  };

  for (const file of changed) {
    const generated = GENERATED.some((p) => p.test(file));
    if (!SOURCES.includes(file) && !generated) problems.push(`not allowed to change: ${file}`);
    else if (!after(file)) problems.push(`not allowed to delete: ${file}`);
  }

  // ── Pages ─────────────────────────────────────────────────────────────────
  const load = (read) => {
    const pages = new Map();
    for (const file of PAGE_FILES) {
      const list = json(read, file, []);
      if (!Array.isArray(list)) {
        problems.push(`must be a list of pages: ${file}`);
        continue;
      }
      for (const page of list) {
        if (!page || typeof page.route !== 'string') problems.push(`a page without an address in ${file}`);
        else if (pages.has(page.route)) problems.push(`two pages with the address ${page.route}`);
        else pages.set(page.route, page);
      }
    }
    return pages;
  };
  const old = load(before);
  const now = load(after);
  const known = new Set(Object.keys(json(before, 'seo/metadata.json', {})));
  const changedPages = new Set();
  const addedText = []; // [where, sentence], for the wording rules below
  let newPages = 0;

  for (const route of old.keys()) if (!now.has(route)) problems.push(`${route} was removed or renamed; suggest it in the report instead`);
  for (const [route, page] of now) {
    const was = old.get(route);
    if (same(was, page)) continue;
    const real = !was || CONTENT_FIELDS.some((f) => plain(was[f]) !== plain(page[f]));
    if (real) changedPages.add(route);
    addedText.push(...added(strings(was ?? {}).flatMap(sentences), strings(page).flatMap(sentences)).map((s) => [route, s]));

    for (const field of Object.keys(page)) if (!PAGE_FIELDS.includes(field)) problems.push(`${route}: unknown field "${field}"`);
    for (const text of strings(page)) if (/<\/?[a-z][^>]*>/i.test(text)) problems.push(`${route}: HTML is not allowed in page text`);

    if (!was) {
      newPages += 1;
      notes.push(`New page ${route}. Is there a real search need that no other page covers?`);
      if (!ROUTE.test(route)) problems.push(`${route}: not a valid address`);
      if (known.has(route)) problems.push(`${route}: this address is already in use`);
      for (const field of REQUIRED) if (page[field] === undefined || page[field] === '') problems.push(`${route}: "${field}" is missing`);
      if (!page.sources?.length) problems.push(`${route}: a new page needs at least one source`);
      if (page.siteIndex) problems.push(`${route}: siteIndex is only for the site index`);
      if (!recent.includes(page.updated)) problems.push(`${route}: "updated" must be today's date, ${today}`);
    } else {
      for (const field of FIXED_FIELDS) if (!same(was[field], page[field])) problems.push(`${route}: "${field}" may not change`);
      if (real && !recent.includes(page.updated)) problems.push(`${route}: the text changed, so "updated" must be today's date, ${today}`);
      if (!real && was.updated !== page.updated) problems.push(`${route}: "updated" changed but the text did not`);
      if (real && was.updated && Date.parse(today) - Date.parse(was.updated) < 28 * DAY)
        notes.push(`${route} was already changed on ${was.updated}, less than 28 days ago. Is the reason in the report?`);
    }
    const oldSources = new Set((was?.sources ?? []).map((s) => JSON.stringify(s)));
    for (const source of page.sources ?? []) {
      if (oldSources.has(JSON.stringify(source))) continue;
      const name = host(source?.[1]);
      if (!source?.[0] || !name) problems.push(`${route}: a new source needs a name and an https address`);
      else if (BANNED_SOURCES.test(name) || NO_LINK_HOSTS.test(name)) problems.push(`${route}: ${name} may not be used as a source link`);
      else notes.push(`New source on ${route}: ${source[1]}. Does it say what the page says?`);
    }
  }
  if (newPages > MAX_NEW_PAGES) problems.push(`${newPages} pages were added; the limit is ${MAX_NEW_PAGES}`);

  // ── Facts ─────────────────────────────────────────────────────────────────
  if (changed.includes(FACTS_FILE)) {
    const byClaim = (read) => new Map((json(read, FACTS_FILE, {}).facts ?? []).map((f) => [f.claim, f]));
    const oldFacts = byClaim(before);
    const newFacts = byClaim(after);
    for (const claim of oldFacts.keys()) if (!newFacts.has(claim)) problems.push(`the fact "${claim}" was removed; mark it as outdated instead`);
    for (const [claim, fact] of newFacts) {
      if (same(oldFacts.get(claim), fact)) continue;
      const name = host(fact.source_url);
      if (!fact.source_name || !fact.source_date || !fact.status) problems.push(`the fact "${claim}" needs source_name, source_date and status`);
      if (!name && !/ganesh housing|developer/i.test(fact.source_name ?? '')) problems.push(`the fact "${claim}" needs an https source_url`);
      if (name && BANNED_SOURCES.test(name)) problems.push(`the fact "${claim}" comes from a property portal: ${name}`);
      notes.push(`Fact "${claim}" is new or changed. Check it against its source.`);
      addedText.push([FACTS_FILE, String(fact.value ?? '')]);
    }
  }

  // ── Homepage and llms.txt ─────────────────────────────────────────────────
  const oldHtml = before('index.html');
  const newHtml = after('index.html');
  if (oldHtml !== newHtml) {
    const [a, b] = [fixedParts(oldHtml), fixedParts(newHtml)];
    for (const part of Object.keys(a)) if (!same(a[part], b[part])) problems.push(`index.html: ${part} may not change`);
    for (const id of matches(oldHtml, /\sid="[^"]+"/g)) if (!newHtml.includes(id)) problems.push(`index.html:${id} was removed`);
    addedText.push(...added(sentences(htmlText(oldHtml)), sentences(htmlText(newHtml))).map((s) => ['/', s]));
  }
  const oldHome = json(before, HOME_META, {});
  const newHome = json(after, HOME_META, {});
  const mainText = (html) => plain(htmlText(html.slice(html.search(/<body\b/))));
  const homeChanged = mainText(oldHtml) !== mainText(newHtml) || oldHome.title !== newHome.title || oldHome.description !== newHome.description;
  if (homeChanged) changedPages.add('/');
  if (!same(Object.keys(oldHome), Object.keys(newHome))) problems.push(`${HOME_META}: fields may not be added or removed`);
  addedText.push(...added(strings(oldHome).flatMap(sentences), strings(newHome).flatMap(sentences)).map((s) => ['/', s]));
  const schemaDate = newHtml.match(/"dateModified"\s*:\s*"([^"]+)"/)?.[1];
  for (const field of ['content_updated', 'sitemap_lastmod']) {
    if (homeChanged && !recent.includes(newHome[field])) problems.push(`the homepage changed, so "${field}" in ${HOME_META} must be today's date, ${today}`);
    if (!homeChanged && oldHome[field] !== newHome[field]) problems.push(`"${field}" in ${HOME_META} changed but the homepage did not`);
  }
  if (schemaDate !== newHome.content_updated) problems.push(`"dateModified" in index.html must match "content_updated" in ${HOME_META}`);
  addedText.push(...added(sentences(before('llms.txt')), sentences(after('llms.txt'))).map((s) => ['llms.txt', s]));

  const links = (read) => ['index.html', 'llms.txt'].flatMap((f) => matches(read(f), /\bhttps?:\/\/[^\s"'<>)]+/g));
  for (const url of new Set(added(links(before), links(after)))) {
    const name = host(url.replace(/&amp;/g, '&'));
    if (!name || BANNED_SOURCES.test(name) || NO_LINK_HOSTS.test(name)) problems.push(`this link may not be added: ${url}`);
    else if (!/millionmindstechcity\.in$|^schema\.org$/.test(name)) notes.push(`New outside link: ${url}`);
  }
  for (const file of ['index.html', ...changed.filter((f) => GENERATED.some((p) => p.test(f)) && f.endsWith('.html'))])
    if (BANNED_SCHEMA.test(after(file)) && !BANNED_SCHEMA.test(before(file))) problems.push(`${file}: review, rating, offer or price schema is not allowed`);

  // ── Wording ───────────────────────────────────────────────────────────────
  const identity = (read) =>
    SOURCES.filter((f) => f !== LOG_FILE).flatMap((file) => {
      const text = read(file);
      const parts = file.endsWith('.json') ? strings(json(read, file, null)) : file.endsWith('.html') ? [htmlText(text), ...matches(text, /content="[^"]*"/g)] : [text];
      return parts.flatMap(sentences).filter((s) => IDENTITY.test(s)).map((s) => `${file}: ${s}`);
    });
  const [idBefore, idAfter] = [identity(before), identity(after)];
  for (const s of added(idAfter, idBefore)) problems.push(`"who we are" wording was removed or changed in ${s.slice(0, 160)}`);
  for (const s of added(idBefore, idAfter)) problems.push(`"who we are" wording was added or changed in ${s.slice(0, 160)}`);

  const oldAll = SOURCES.map(before).join('\n');
  for (const [where, s] of addedText) {
    if (RERA.test(s)) problems.push(`${where}: a RERA number was added; only a person may add one`);
    if (RATE.test(s) || (MONEY.test(s) && PRICE_WORDS.test(s) && !POLICY_WORDS.test(s))) problems.push(`${where}: a rent or price was added; write "price on request"`);
    if (/\b(?:leased|signed|tenants?|occupied|occupiers?|operational|operating|moved in)\b/i.test(s)) notes.push(`${where}: says who has leased, signed or moved in. Check it word for word: "${s.slice(0, 200)}"`);
    for (const figure of s.match(/(?:₹|\bRs\.?)\s?[\d,.]+(?:\s*(?:crore|lakh|cr)\b)?|\d[\d,.]*\+?\s?(?:%|(?:million |lakh )?sq\.? ?ft|acres|crore|million|jobs|seats|km|minutes|min\b)/gi) ?? [])
      if (!oldAll.includes(figure)) notes.push(`New figure on ${where}: ${figure.trim()}. Check its source.`);
  }
  for (const file of changed)
    if (BANNED.test(after(file)) && !BANNED.test(before(file))) problems.push(`our company name may not appear on this site: ${file}`);

  // ── Limits and log ────────────────────────────────────────────────────────
  for (const { path, until } of frozen)
    if (today < until && changedPages.has(path)) problems.push(`${path} is still being measured; do not change it before ${until}`);
  if (changedPages.size > MAX_PAGES_CHANGED) problems.push(`${changedPages.size} pages changed; the limit is ${MAX_PAGES_CHANGED}`);

  const headings = (text) => text.match(/^### \d{4}-\d\d-\d\d.*$/gm) ?? [];
  const [oldLog, newLog] = [before(LOG_FILE), after(LOG_FILE)];
  const entries = headings(newLog).length - headings(oldLog).length;
  if (entries > MAX_LOG_ENTRIES) problems.push(`${entries} changes were logged; the limit is ${MAX_LOG_ENTRIES}`);
  if (entries < 0) problems.push(`entries were deleted from ${LOG_FILE}`);
  if (changed.some((f) => f !== LOG_FILE) && entries <= 0) problems.push(`something changed but nothing was added to ${LOG_FILE}`);
  const freshLog = added(oldLog.split('\n'), newLog.split('\n')).join('\n');
  for (const route of changedPages) {
    const named = route === '/' ? /(?:^|[\s`(])\/(?=[\s`),.;]|$)|home ?page/im.test(freshLog) : new RegExp(`${route.replace(/[-/]/g, '\\$&')}(?![\\w/-])`).test(freshLog);
    if (!named) problems.push(`${route} changed but is not named in the new ${LOG_FILE} entries`);
  }

  return { problems: [...new Set(problems)], notes: [...new Set(notes)], changedPages: [...changedPages] };
}

/** India's date: the site's pages and log use it. */
export const indiaDate = (ms = Date.now()) => new Date(ms + 5.5 * 3600e3).toISOString().slice(0, 10);

function main() {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'ignore'] });
  const names = (...args) => git(...args, '-z').split('\0').filter(Boolean);
  const cache = new Map();
  const before = (file) => {
    if (!cache.has(file)) {
      try {
        cache.set(file, git('show', `HEAD:${file}`));
      } catch {
        cache.set(file, '');
      }
    }
    return cache.get(file);
  };
  const after = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '');
  const changed = [...new Set([...names('diff', '--name-only', '--no-renames', 'HEAD'), ...names('ls-files', '--others', '--exclude-standard')])];

  const links = changed.filter((file) => existsSync(file) && lstatSync(file).isSymbolicLink());
  const { problems, notes, changedPages } = guard({ before, after, changed, today: indiaDate() });
  for (const file of links) problems.push(`links to other files are not allowed: ${file}`);

  if (existsSync(RUN_DIR) || notes.length) {
    mkdirSync(RUN_DIR, { recursive: true });
    writeFileSync(join(RUN_DIR, 'review-notes.md'), notes.map((n) => `- ${n}\n`).join(''));
  }
  if (problems.length) {
    console.error('[seo-guard] FAIL');
    for (const problem of problems) console.error(`  ${problem}`);
    process.exit(1);
  }
  console.log(`[seo-guard] PASS: ${changed.length} file(s), ${changedPages.length} page(s) changed`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
