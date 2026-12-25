// Pulls search and analytics data for the weekly SEO agent into data/seo/.
// That folder is git-ignored: the data is private and this repository can be public.
//
//   node scripts/seo-data-pull.mjs                 everything
//   node scripts/seo-data-pull.mjs --skip-index    without URL Inspection (faster)
//
// Sources, all read-only:
//   search.json         Search Console, last 28 days and the 28 days before
//   opportunities.json  worked out from search.json: where to look first
//   index-status.json   URL Inspection for the sitemap pages, enquiry pages first
//   analytics.json      GA4: enquiries, contact taps, sources, AI-assistant visits
//   status.json         what was received, notes, Google's current ranking updates
//
// Access (a missing one is skipped with a note, never a crash):
//   GOOGLE_SA_KEY     service-account JSON. On a Mac the file at GSC_KEY_FILE
//                     (default: gsc-key.json in a folder of ~/.config) is used.
//   GSC_SITE_URL      "sc-domain:millionmindstechcity.in" or
//                     "https://www.millionmindstechcity.in/". When empty, the
//                     script finds which of the two the robot can read.
//   GA4_PROPERTY_ID   digits only, this site's own property. On a Mac:
//                     millionminds-ga4-property-id in the same folder
//
// The console says WHETHER data arrived, never how much: workflow logs are public.

import { createSign } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { Agent, request } from "node:https";
import { homedir } from "node:os";
import { join } from "node:path";
import { AI_SOURCES, CONTACT_EVENTS, DOMAIN, LEAD_EVENT, LEAD_SOURCE_PARAM, OUT_DIR, PRIORITY_PAGES, SITE } from "./seo-agent-config.mjs";

const DAY = 86_400_000;
const LAG_DAYS = 3; // Search Console data is complete after 2-3 days
const WINDOW_DAYS = 28;
const PAGE_SIZE = 25_000;
const MAX_INSPECTIONS = 400; // Google allows 2,000 a day and 600 a minute
const INSPECT_AT_ONCE = 24; // each takes about 7 seconds, so about 200 a minute
const GSC_CHOICES = [`sc-domain:${DOMAIN}`, `${SITE}/`, `https://${DOMAIN}/`];
const localFile = (name) => {
  const base = join(homedir(), ".config");
  const folders = existsSync(base) ? readdirSync(base) : [];
  return folders.map((folder) => join(base, folder, name)).find((file) => existsSync(file)) ?? join(base, "seo-agent", name);
};

const notes = [];
const isoDate = (d) => d.toISOString().slice(0, 10);

function windows() {
  const end = new Date(Date.now() - LAG_DAYS * DAY);
  const back = (from, days) => new Date(from.getTime() - days * DAY);
  const start = back(end, WINDOW_DAYS - 1);
  const prevEnd = back(start, 1);
  return {
    current: { startDate: isoDate(start), endDate: isoDate(end) },
    previous: { startDate: isoDate(back(prevEnd, WINDOW_DAYS - 1)), endDate: isoDate(prevEnd) },
  };
}

function readKey() {
  const file = process.env.GSC_KEY_FILE || localFile("gsc-key.json");
  const text = process.env.GOOGLE_SA_KEY || (existsSync(file) ? readFileSync(file, "utf8") : "");
  if (!text) {
    notes.push("Google key not set; Google sources skipped.");
    return null;
  }
  try {
    const key = JSON.parse(text);
    if (key.client_email && key.private_key) return key;
  } catch {
    // fall through
  }
  notes.push("The Google key is not a valid service-account JSON file; Google sources skipped.");
  return null;
}

const tokens = new Map();
async function accessToken(key, scope) {
  if (tokens.has(scope)) return tokens.get(scope);
  const now = Math.floor(Date.now() / 1000);
  const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    iss: key.client_email,
    scope: `https://www.googleapis.com/auth/${scope}`,
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(key.private_key, "base64url");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error("Google refused the key");
  const token = (await response.json()).access_token;
  tokens.set(scope, token);
  return token;
}

/** Short, fixed wording: Google's own error text can carry ids and does not belong in a public log. */
function explain(status, body) {
  const reason = JSON.stringify(body?.error ?? "");
  if (/SERVICE_DISABLED|has not been used in project|it is disabled/i.test(reason)) return "this Google API is not switched on in the Google Cloud project";
  if (status === 401) return "Google refused the key";
  if (status === 403) return "the robot account has no access to this property";
  if (status === 404) return "property not found; check the id";
  if (status === 429) return "Google's request limit was reached";
  if (/customEvent/i.test(reason)) return "the custom dimension is not registered in GA4 yet";
  return `HTTP ${status}`;
}

/**
 * One request, over its own connection. Not fetch(): newer Node versions send
 * every fetch to a host down one HTTP/2 connection, where Google handles the
 * index checks almost one by one and the pull takes many minutes.
 */
const agent = new Agent({ keepAlive: true, maxSockets: 40 });
function send(url, token, body) {
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      { agent, method: body ? "POST" : "GET", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, signal: AbortSignal.timeout(45_000) },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("error", reject);
        res.on("end", () => {
          let json = null;
          try {
            json = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          } catch {
            // an error page, not JSON
          }
          resolve({ status: res.statusCode, json });
        });
      },
    );
    req.on("error", reject);
    req.end(body && JSON.stringify(body));
  });
}

async function call(url, token, body) {
  for (let attempt = 1; ; attempt++) {
    let response;
    try {
      response = await send(url, token, body);
    } catch (error) {
      if (attempt === 3) throw new Error(/Timeout|Abort/.test(error.name) ? "timed out" : "network error");
      await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
      continue;
    }
    if (response.status === 200 && response.json) return response.json;
    if ((response.status >= 500 || response.status === 429) && attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, 3000 * attempt));
      continue;
    }
    throw new Error(explain(response.status, response.json));
  }
}

// ── Search Console ──────────────────────────────────────────────────────────

/** With and without www, one page. */
const toPath = (url) => url.replace(new RegExp(`^https?://(www\\.)?${DOMAIN.replaceAll(".", "\\.")}`), "").replace(/#.*$/, "").replace(/(.)\/$/, "$1") || "/";

/** The Search Console property to read: the one that was set, or the first the robot can open. */
async function findProperty(key) {
  const token = await accessToken(key, "webmasters.readonly");
  const wanted = (process.env.GSC_SITE_URL || "").trim();
  if (wanted && !wanted.includes(DOMAIN)) throw new Error("GSC_SITE_URL is not this website");
  const { siteEntry = [] } = await call("https://www.googleapis.com/webmasters/v3/sites", token);
  const open = siteEntry.filter((site) => site.permissionLevel !== "siteUnverifiedUser").map((site) => site.siteUrl);
  const found = (wanted ? [wanted] : GSC_CHOICES).find((site) => open.includes(site));
  if (!found) throw new Error("the robot account has no access to this website yet; add it in Search Console");
  return found;
}

async function searchConsole(key, property, range) {
  const token = await accessToken(key, "webmasters.readonly");
  const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(property)}/searchAnalytics/query`;
  const query = async (dimensions, dates) => {
    const rows = [];
    for (let startRow = 0; ; startRow += PAGE_SIZE) {
      const batch = (await call(url, token, { ...dates, dimensions, rowLimit: PAGE_SIZE, startRow, dataState: "final" })).rows ?? [];
      rows.push(...batch);
      if (batch.length < PAGE_SIZE) break;
    }
    return rows.map((row) => ({
      ...Object.fromEntries(dimensions.map((d, i) => [d, d === "page" ? toPath(row.keys[i]) : row.keys[i]])),
      clicks: row.clicks,
      impressions: row.impressions,
      ctr: Number(row.ctr.toFixed(4)),
      position: Number(row.position.toFixed(1)),
    }));
  };
  const both = { startDate: range.previous.startDate, endDate: range.current.endDate };
  const [dates, pages, queries, queryPages, countries, devices, pageCountries, prevPages, prevQueries, prevQueryPages] = await Promise.all([
    query(["date"], both),
    query(["page"], range.current),
    query(["query"], range.current),
    query(["query", "page"], range.current),
    query(["country"], range.current),
    query(["device"], range.current),
    query(["page", "country"], range.current),
    query(["page"], range.previous),
    query(["query"], range.previous),
    query(["query", "page"], range.previous),
  ]);
  return {
    range,
    dates,
    current: { pages, queries, queryPages, countries, devices, pageCountries },
    previous: { pages: prevPages, queries: prevQueries, queryPages: prevQueryPages },
  };
}

const BRAND = /million.?minds?|\bmmtc\b|\bm.?one\b|ganesh (?:housing|million)/i;
const GCC = /\bgcc\b|\bgic\b|capability cent|captive cent|global in.?house|back.?office/i;
const INVEST = /\binvest|\bnri\b|\bbuy\b|for sale|resale|\broi\b|yield|pre.?leased|\breit\b|fractional|\bflats?\b|apartment|\bbhk\b|residen/i;
const RETAIL = /show.?room|\bretail\b|\bshops?\b|\bmall\b|restaurant|high street|food court/i;
const SEZ = /\bsez\b|special economic|\bit.?park|tech.?park|software park/i;
const OFFICE = /office|work.?space|cowork|co-work|commercial (?:space|property)|corporate|lease|leasing|for rent|floor.?plate|business park|built.?to.?suit/i;
const GUIDE = /meaning|full form|what is|how to|\bvs\b|versus|difference|policy|checklist|calculator|grade a\b/i;
/** First match wins. A guide question about offices is still a guide question. */
export const intentOf = (query) =>
  BRAND.test(query) ? "brand"
  : GUIDE.test(query) ? "guide"
  : GCC.test(query) ? "gcc"
  : INVEST.test(query) ? "investor"
  : RETAIL.test(query) ? "showroom"
  : SEZ.test(query) ? "sez"
  : OFFICE.test(query) ? "office"
  : "area or other";
const INTENTS = ["brand", "office", "gcc", "sez", "showroom", "investor", "guide", "area or other"];
const MONEY = ["office", "gcc", "sez", "showroom", "investor"];

/** Where to look first. Everything here comes from search.json. */
export function opportunities({ current, previous }) {
  const byImpressions = (a, b) => b.impressions - a.impressions;
  const withIntent = (row) => ({ ...row, intent: intentOf(row.query) });
  const money = (row) => MONEY.includes(row.intent);
  const rows = current.queryPages.map(withIntent).sort(byImpressions);
  const prevPage = new Map();
  for (const row of previous.pages) {
    const seen = prevPage.get(row.page) ?? { clicks: 0, impressions: 0 };
    prevPage.set(row.page, { clicks: seen.clicks + row.clicks, impressions: seen.impressions + row.impressions });
  }

  const pagesPerQuery = new Map();
  for (const row of rows) pagesPerQuery.set(row.query, [...(pagesPerQuery.get(row.query) ?? []), row]);

  const totals = (list) =>
    Object.fromEntries(
      INTENTS.map((intent) => {
        const mine = list.filter((row) => intentOf(row.query) === intent);
        return [intent, { clicks: mine.reduce((n, r) => n + r.clicks, 0), impressions: mine.reduce((n, r) => n + r.impressions, 0) }];
      }),
    );

  return {
    byIntent: { current: totals(current.queries), previous: totals(previous.queries) },
    brandQueries: rows.filter((r) => r.intent === "brand").slice(0, 60),
    enquiryQueriesNearPageOne: rows.filter((r) => money(r) && r.position >= 4 && r.position <= 25 && r.impressions >= 5).slice(0, 80),
    guideAndAreaQueriesNearPageOne: rows.filter((r) => !money(r) && r.intent !== "brand" && r.position >= 4 && r.position <= 15 && r.impressions >= 10).slice(0, 50),
    pagesShownButRarelyClicked: current.pages.filter((r) => r.impressions >= 50 && r.position <= 12 && r.ctr < 0.01).sort(byImpressions).slice(0, 40),
    severalPagesForOneQuery: [...pagesPerQuery]
      .filter(([, list]) => list.length > 1 && (money(list[0]) || list[0].intent === "brand") && list.reduce((n, r) => n + r.impressions, 0) >= 10)
      .slice(0, 40)
      .map(([query, list]) => ({ query, pages: list.slice(0, 6).map(({ page, clicks, impressions, position }) => ({ page, clicks, impressions, position })) })),
    pagesLosingClicks: [...prevPage]
      .map(([page, before]) => {
        const now = current.pages.filter((r) => r.page === page).reduce((n, r) => n + r.clicks, 0);
        return { page, clicksBefore: before.clicks, clicksNow: now, change: now - before.clicks };
      })
      .filter((row) => row.change <= -2)
      .sort((a, b) => a.change - b.change)
      .slice(0, 25),
    pagesClickedFromAbroad: current.pageCountries.filter((r) => r.country !== "ind" && r.clicks > 0).sort((a, b) => b.clicks - a.clicks).slice(0, 40),
    longQuestions: rows.filter((r) => r.query.split(" ").length >= 8).slice(0, 60),
  };
}

// ── Index status ────────────────────────────────────────────────────────────

async function sitemapPages() {
  const get = async (path) => {
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await fetch(`${SITE}${path}`, { signal: AbortSignal.timeout(30_000) });
        if (!response.ok) throw new Error(`sitemap answered HTTP ${response.status}`);
        return [...(await response.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
      } catch (error) {
        if (attempt === 3) throw error;
        await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
      }
    }
  };
  const paths = new Set((await get("/sitemap.xml")).map(toPath));
  const first = PRIORITY_PAGES.filter((path) => paths.has(path) || path === "/");
  return [...new Set([...first, ...paths])];
}

/** Google's own wording for structured-data errors, e.g. "Merchant listings: Missing field". */
const richErrors = ({ detectedItems = [] }) => [
  ...new Set(
    detectedItems.flatMap(({ richResultType, items = [] }) =>
      items.flatMap(({ issues = [] }) => issues.filter((i) => i.severity === "ERROR").map((i) => `${richResultType}: ${i.issueMessage}`)),
    ),
  ),
];

async function indexStatus(key, property) {
  const token = await accessToken(key, "webmasters.readonly");
  const all = await sitemapPages();
  if (all.length > MAX_INSPECTIONS) notes.push("Some sitemap pages were not inspected, to stay within Google's daily limit.");
  const queue = all.slice(0, MAX_INSPECTIONS);
  const pages = [];
  const worker = async () => {
    for (let path = queue.shift(); path; path = queue.shift()) {
      try {
        const { inspectionResult } = await call("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", token, {
          inspectionUrl: `${SITE}${path}`,
          siteUrl: property,
        });
        const status = inspectionResult?.indexStatusResult ?? {};
        pages.push({
          path,
          indexed: status.verdict === "PASS",
          coverage: status.coverageState ?? "",
          lastCrawl: (status.lastCrawlTime ?? "").slice(0, 10),
          ...(status.googleCanonical && status.googleCanonical !== status.userCanonical ? { googleCanonical: status.googleCanonical } : {}),
          ...(inspectionResult?.richResultsResult?.verdict === "FAIL" ? { richResults: richErrors(inspectionResult.richResultsResult) } : {}),
        });
      } catch (error) {
        pages.push({ path, error: error.message });
      }
    }
  };
  await Promise.all(Array.from({ length: INSPECT_AT_ONCE }, worker));
  if (pages.every((page) => page.error)) throw new Error(pages[0]?.error ?? "no pages found");
  const order = new Map(all.map((path, i) => [path, i]));
  pages.sort((a, b) => order.get(a.path) - order.get(b.path));
  return { notIndexed: pages.filter((page) => page.indexed === false), pages };
}

// ── GA4 ─────────────────────────────────────────────────────────────────────

async function analytics(key, propertyId, range) {
  const token = await accessToken(key, "analytics.readonly");
  const url = `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`;
  const report = async (dimensions, metrics, dates, dimensionFilter) => {
    const result = await call(url, token, {
      dateRanges: [dates],
      dimensionFilter,
      dimensions: dimensions.map((name) => ({ name })),
      metrics: metrics.map((name) => ({ name })),
      limit: 1000,
    });
    return (result.rows ?? []).map((row) => ({
      ...Object.fromEntries(dimensions.map((d, i) => [d, row.dimensionValues[i].value])),
      ...Object.fromEntries(metrics.map((m, i) => [m, Number(row.metricValues[i].value)])),
    }));
  };
  const visits = ["sessions", "engagedSessions"];
  const events = (values) => ({ filter: { fieldName: "eventName", inListFilter: { values } } });
  const enquiries = events([LEAD_EVENT]);
  const contacts = events(CONTACT_EVENTS);

  const period = async (dates) => {
    const [landingPages, sourceLandingPages, devices, countries, allEvents, byLanding, byPage, bySource, byDevice, byCountry, tapsByPage, tapsBySource] = await Promise.all([
      report(["landingPage"], visits, dates),
      report(["sessionSource", "sessionMedium", "landingPage"], visits, dates),
      report(["deviceCategory"], visits, dates),
      report(["country"], visits, dates),
      report(["eventName"], ["eventCount"], dates),
      report(["landingPage"], ["eventCount"], dates, enquiries),
      report(["pagePath"], ["eventCount"], dates, enquiries),
      report(["sessionSource", "sessionMedium"], ["eventCount"], dates, enquiries),
      report(["deviceCategory"], ["eventCount"], dates, enquiries),
      report(["country"], ["eventCount"], dates, enquiries),
      report(["pagePath", "eventName"], ["eventCount"], dates, contacts),
      report(["sessionSource", "sessionMedium", "eventName"], ["eventCount"], dates, contacts),
    ]);
    return {
      landingPages,
      devices,
      countries,
      events: allEvents,
      sources: sourceLandingPages.filter((row) => !AI_SOURCES.test(row.sessionSource)).slice(0, 300),
      aiAssistantVisits: sourceLandingPages.filter((row) => AI_SOURCES.test(row.sessionSource)),
      enquiries: { byLandingPage: byLanding, byPage, bySource, byDevice, byCountry },
      contactTaps: { byPage: tapsByPage, bySource: tapsBySource },
    };
  };
  const [current, previous] = await Promise.all([period(range.current), period(range.previous)]);
  try {
    current.enquiries.byForm = await report([`customEvent:${LEAD_SOURCE_PARAM}`], ["eventCount"], range.current, enquiries);
  } catch (error) {
    notes.push(`Enquiries by form skipped: ${error.message}.`);
  }
  let setup = null;
  try {
    const { keyEvents = [] } = await call(`https://analyticsadmin.googleapis.com/v1beta/properties/${propertyId}/keyEvents`, token);
    setup = { enquiryIsKeyEvent: keyEvents.some((event) => event.eventName === LEAD_EVENT) };
  } catch (error) {
    notes.push(`Key-event check skipped: ${error.message}.`);
  }
  return { range, setup, current, previous };
}

// ── Google's ranking updates (public information) ───────────────────────────

async function rankingUpdates() {
  const response = await fetch("https://status.search.google.com/incidents.json", { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json())
    .filter((item) => /update/i.test(item.external_desc ?? "") && Date.now() - Date.parse(item.begin) < 120 * DAY)
    .map((item) => {
      const latest = item.updates?.[0]?.text ?? "";
      // Google also lists updates it has only announced, with a start date and no end date.
      const announcedOnly = !item.end && /scheduled to be released|preannounced/i.test(latest);
      return {
        name: item.external_desc,
        state: item.end ? "finished" : announcedOnly ? "announced, not started" : "rolling out",
        begin: item.begin?.slice(0, 10),
        end: item.end?.slice(0, 10) ?? null,
        latest: latest.slice(0, 400),
      };
    });
}

// ── Main ────────────────────────────────────────────────────────────────────

/** JSON with one row per line, so the agent can search it with Grep. */
function save(name, value) {
  const lines = (v, pad) => {
    if (Array.isArray(v)) return v.length ? `[\n${v.map((x) => `${pad}  ${JSON.stringify(x)}`).join(",\n")}\n${pad}]` : "[]";
    if (v && typeof v === "object")
      return `{\n${Object.entries(v)
        .map(([k, x]) => `${pad}  ${JSON.stringify(k)}: ${lines(x, `${pad}  `)}`)
        .join(",\n")}\n${pad}}`;
    return JSON.stringify(v ?? null);
  };
  writeFileSync(join(OUT_DIR, name), `${lines(value, "")}\n`);
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const range = windows();
  const key = readKey();
  const idFile = localFile("millionminds-ga4-property-id");
  const propertyId = (process.env.GA4_PROPERTY_ID || (existsSync(idFile) ? readFileSync(idFile, "utf8") : "")).replace(/\D/g, "");

  const attempt = async (label, allowed, run) => {
    if (!allowed) return null;
    try {
      return await run();
    } catch (error) {
      const message = /DECODER|asn1|PEM|unsupported/i.test(error.message) ? "the Google key is damaged; paste the whole file again" : error.message;
      notes.push(`${label} skipped: ${message}.`);
      return null;
    }
  };
  if (key && !propertyId) notes.push("GA4_PROPERTY_ID not set; GA4 skipped.");
  const property = await attempt("Search Console and URL Inspection", key, () => findProperty(key));
  const [search, index, ga4, updates] = await Promise.all([
    attempt("Search Console", property, () => searchConsole(key, property, range)),
    attempt("URL Inspection", property && !process.argv.includes("--skip-index"), () => indexStatus(key, property)),
    attempt("GA4", key && propertyId, () => analytics(key, propertyId, range)),
    attempt("Google update status", true, rankingUpdates),
  ]);

  const received = { searchConsole: Boolean(search), indexStatus: Boolean(index), analytics: Boolean(ga4) };
  save("status.json", { generatedAt: new Date().toISOString(), range, received, googleUpdates: updates ?? [], notes });
  // Always written, so an old file is never mistaken for this week's data.
  save("search.json", search ?? { notes });
  save("opportunities.json", search ? opportunities(search) : { notes });
  save("index-status.json", index ?? { notes });
  save("analytics.json", ga4 ?? { notes });

  const say = (label, ok) => console.log(`[seo-data] ${label}: ${ok ? "received" : "not available"}`);
  say("Search Console", search);
  say("URL Inspection", index);
  say("GA4", ga4);
  if (ga4?.setup) console.log(`[seo-data] ${LEAD_EVENT} is ${ga4.setup.enquiryIsKeyEvent ? "" : "NOT "}marked as a key event`);
  for (const update of updates ?? []) if (update.state !== "finished") console.log(`[seo-data] Google: ${update.name} (${update.state})`);
  for (const note of notes) console.log(`[seo-data] note: ${note}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await main();
  agent.destroy();
}
