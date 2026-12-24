// Private weekly report in plain words, with real figures.
//
//   node scripts/seo-report.mjs            pull fresh data, write the report, open it (Mac)
//   node scripts/seo-report.mjs --no-pull  use the data already in data/seo/
//
// Writes data/seo/report.html, which is git-ignored. It never runs in GitHub
// Actions, because the logs there can be public.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { OUT_DIR } from "./seo-agent-config.mjs";

if (process.env.CI) {
  console.error("[seo-report] This report holds private figures and must not run in a public workflow.");
  process.exit(1);
}
if (!process.argv.includes("--no-pull")) execFileSync(process.execPath, ["scripts/seo-data-pull.mjs"], { stdio: "inherit" });

const read = (name) => {
  const file = join(OUT_DIR, name);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
};
const status = read("status.json");
const search = read("search.json");
const chances = read("opportunities.json");
const index = read("index-status.json");
const ga4 = read("analytics.json");
const speed = read("speed.json");

const esc = (value) => String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const num = (value) => Number(value ?? 0).toLocaleString("en-IN");
const sum = (rows, key) => (rows ?? []).reduce((total, row) => total + row[key], 0);
const day = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const change = (now, before) => (before ? `${now >= before ? "+" : ""}${Math.round(((now - before) / before) * 100)}%` : "new");
const table = (heads, rows) =>
  rows.length
    ? `<div class="wide"><table><tr>${heads.map((h) => `<th>${esc(h)}</th>`).join("")}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table></div>`
    : "<p>Nothing to show.</p>";
const section = (title, note, body) => `<section><h2>${esc(title)}</h2>${note ? `<p>${esc(note)}</p>` : ""}${body}</section>`;
const parts = [];

if (search.dates) {
  const { current, previous } = search.range;
  const between = ({ startDate, endDate }) => search.dates.filter((row) => row.date >= startDate && row.date <= endDate);
  const [now, before, week, weekBefore] = [between(current), between(previous), search.dates.slice(-7), search.dates.slice(-14, -7)];
  const line = (label, a, b) => [label, num(sum(a, "clicks")), num(sum(b, "clicks")), change(sum(a, "clicks"), sum(b, "clicks")), num(sum(a, "impressions")), change(sum(a, "impressions"), sum(b, "impressions"))];
  parts.push(
    section(
      "Google search",
      `28 days: ${day(current.startDate)} to ${day(current.endDate)}, against the 28 days before.`,
      table(["Period", "Clicks", "Before", "Change", "Times shown", "Change"], [line("Last 28 days", now, before), line("Last 7 days", week, weekBefore)]),
    ),
  );
  const names = { brand: "The project by name", office: "Office space", gcc: "Global capability centres", sez: "SEZ and IT parks", showroom: "Showrooms and shops", investor: "Buyers and investors", guide: "Guides and questions", "area or other": "Areas and other" };
  parts.push(
    section(
      "What people searched for",
      "Google hides rare searches, so these add up to less than the total.",
      table(
        ["Kind of search", "Clicks", "Before", "Times shown", "Before"],
        Object.entries(chances.byIntent.current).map(([kind, row]) => {
          const old = chances.byIntent.previous[kind] ?? { clicks: 0, impressions: 0 };
          return [names[kind] ?? kind, num(row.clicks), num(old.clicks), num(row.impressions), num(old.impressions)];
        }),
      ),
    ),
  );
  parts.push(
    section(
      "Valuable searches close to page one",
      "Small improvements here can bring enquiries soonest.",
      table(
        ["Search", "Page", "Position", "Times shown", "Clicks"],
        chances.enquiryQueriesNearPageOne.slice(0, 15).map((r) => [r.query, r.page, r.position, num(r.impressions), num(r.clicks)]),
      ),
    ),
  );
  parts.push(section("Pages losing clicks", "", table(["Page", "Before", "Now"], chances.pagesLosingClicks.slice(0, 10).map((r) => [r.page, num(r.clicksBefore), num(r.clicksNow)]))));
}

if (ga4.current) {
  const { current: now, previous: before } = ga4;
  const count = (rows) => sum(rows, "eventCount");
  parts.unshift(
    section(
      "Enquiries",
      "From website analytics. The saved enquiries are the exact record: visitors who block analytics are not counted here.",
      table(
        ["", "Last 28 days", "Before"],
        [
          ["Enquiry forms sent", num(count(now.enquiries.byPage)), num(count(before.enquiries.byPage))],
          ["Phone taps", num(count(now.contactTaps.byPage)), num(count(before.contactTaps.byPage))],
          ["Visits sent by AI assistants", num(sum(now.aiAssistantVisits, "sessions")), num(sum(before.aiAssistantVisits, "sessions"))],
        ],
      ) +
        "<h3>First page seen by people who enquired</h3>" +
        table(["Page", "Enquiries"], [...now.enquiries.byLandingPage].sort((a, b) => b.eventCount - a.eventCount).slice(0, 10).map((r) => [r.landingPage, num(r.eventCount)])),
    ),
  );
}

if (index.pages) {
  const errors = index.pages.filter((page) => page.richResults);
  parts.push(
    section(
      "Is every page in Google?",
      `${num(index.pages.filter((page) => page.indexed).length)} of ${num(index.pages.length)} pages checked are in Google.`,
      (index.notIndexed.length ? table(["Not in Google", "Google says"], index.notIndexed.map((page) => [page.path, page.coverage])) : "") +
        (errors.length
          ? `<h3>Details Google cannot read</h3>${table(
              ["Problem", "Pages"],
              Object.entries(
                errors.flatMap((page) => page.richResults.map((text) => [text, page.path])).reduce((all, [text, path]) => ({ ...all, [text]: [...(all[text] ?? []), path] }), {}),
              ).map(([text, paths]) => [text, paths.length > 3 ? `${paths.length} pages, such as ${paths[0]}` : paths.join(", ")]),
            )}`
          : ""),
    ),
  );
}

if (Array.isArray(speed) && speed.some((page) => page.scores))
  parts.push(
    section(
      "Speed on a phone",
      "Out of 100. Above 90 is good. One measurement each, so a few points up or down mean nothing.",
      table(["Page", "Speed", "Main picture or text appears after"], speed.filter((page) => page.scores).map((page) => [page.path, page.scores.performance, page.largestContentfulPaint])),
    ),
  );

const updates = (status.googleUpdates ?? []).map((item) => [item.name, item.state, item.begin ? day(item.begin) : "", item.end ? day(item.end) : ""]);
if (updates.length) parts.push(section("Google's own changes", "Rankings move by themselves while an update is rolling out.", table(["Update", "State", "Start", "End"], updates)));
if (status.notes?.length) parts.push(section("Missing from this report", "", `<ul>${status.notes.map((note) => `<li>${esc(note)}</li>`).join("")}</ul>`));

const made = new Date(status.generatedAt ?? Date.now()).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "long", timeStyle: "short" });
const file = join(OUT_DIR, "report.html");
writeFileSync(
  file,
  `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Million Minds Tech City weekly search report</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:860px;margin:32px auto;padding:0 16px;color:#151515;background:#fff}h1{font-size:26px;margin:0}h2{font-size:19px;margin:32px 0 4px}h3{font-size:16px;margin:20px 0 4px}p{margin:4px 0 8px;color:#555}.wide{overflow-x:auto}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:7px 14px 7px 0;border-bottom:1px solid #ddd;vertical-align:top}th{font-size:13px;color:#555}</style>
<h1>Million Minds Tech City weekly search report</h1><p>Made ${esc(made)}. Private: do not upload or forward.</p>${parts.join("\n")}</html>\n`,
);
console.log(`[seo-report] written to ${file}`);
if (process.platform === "darwin" && !process.argv.includes("--no-open")) execFileSync("open", [file]);
