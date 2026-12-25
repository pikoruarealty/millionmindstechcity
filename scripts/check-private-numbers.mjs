// Fails if Search Console, GA4 or lead figures appear in text that will be public.
//
//   node scripts/check-private-numbers.mjs
//
// This repository, its pull requests and its workflow logs are public. Checks:
//   1. the change log and the agent's hand-off files, every line, strictly;
//   2. every line added (compared with HEAD) to any other text file, for
//      search-statistics wording only, so floor sizes, land area, seats and other
//      public facts pass. Text that is already in the file at HEAD passes too;
//   3. exact large figures from this week's data, and anything that looks like a key.
// Prints file and line only, never the matching text.
// Tests with made-up figures: node scripts/test-private-numbers.mjs

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { LOG_FILE, OUT_DIR, RUN_DIR } from "./seo-agent-config.mjs";

const STRICT_FILES = [LOG_FILE, `${RUN_DIR}/review.md`, `${RUN_DIR}/review-notes.md`, `${RUN_DIR}/pr-title.txt`, `${RUN_DIR}/pr-body.md`, `${RUN_DIR}/no-changes.md`];
// Written by people; they describe rules and thresholds, not our traffic.
const SKIP = [/^docs\/SEO_(AGENT|REVIEW|AGENT_SETUP)\.md$/, /^CLAUDE\.md$/, /^scripts\//, /^deploy\//, /^\.github\//, /^data\//, /^\.seo-run\//];

const SEARCH = "clicks?|impressions?|impr|ctr|click-through rate|sessions?|page ?views?|key events?|bounce rate";
const PEOPLE = "users|visits|visitors|conversions?|enquir(?:y|ies)|inquir(?:y|ies)|leads?|referrals?|taps?|form submissions?";
const NUMBER = "(?<![\\w.-])\\d[\\d,]*(?:\\.\\d+)?(?:\\s*(?:%|k\\b|thousand|million|mn|lakhs?|crores?))?";
const WORDS = "(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozens?|hundreds?|thousands?)";
const LINK =
  "(?:is|are|was|were|of|at|by|to|from|up|down|rose|fell|grew|dropped|increased|decreased|went|about|around|roughly|only|just|over|under|nearly|now|reached)";
const RANK = /\b(?:position|pos|rank(?:s|ed|ing)?)\b\.?(?:\s*[:=|(~#]\s*|\s+(?:[a-z]+\s+){0,2})#?\d/i;

function patterns(metric) {
  return [
    // "25 clicks", "5% CTR", "1,000 organic impressions"
    new RegExp(`${NUMBER}\\s+(?:[a-z-]+\\s+)?(?:${metric})\\b`, "i"),
    // "CTR: 5%", "clicks rose from 25", "impressions | 1,000"
    new RegExp(`\\b(?:${metric})\\b(?:\\s*[:=|(~]\\s*|\\s+(?:${LINK}\\s+){0,3})${NUMBER}`, "i"),
    // "30% increase in clicks"
    new RegExp(`\\d\\s*%\\s+(?:[a-z]+\\s+){0,3}(?:${metric})\\b`, "i"),
  ];
}
const SITE_PATTERNS = [...patterns(SEARCH), /\b(?:average|google|search) (?:position|rank(?:ing)?)\s*(?:[:=]|of|is|was)?\s*#?\d/i];
const STRICT_PATTERNS = [
  ...patterns(`${SEARCH}|${PEOPLE}`),
  RANK,
  // Amounts in words: "twelve clicks", "clicks doubled", "halved our enquiries"
  new RegExp(`\\b${WORDS}\\s+(?:[a-z-]+\\s+)?(?:clicks|impressions|sessions|users|visits|visitors|conversions|enquiries|inquiries|leads|referrals|taps)\\b`, "i"),
  new RegExp(`\\b(?:${SEARCH}|${PEOPLE})\\b\\s+(?:have |has |had |more than |almost |nearly |about )*(?:doubled|tripled|quadrupled|halved)\\b`, "i"),
  new RegExp(`\\b(?:doubled|tripled|quadrupled|halved)\\s+(?:[a-z]+\\s+){0,2}(?:${SEARCH}|${PEOPLE})\\b`, "i"),
];

/** Dates, periods, property sizes and prices are not traffic: "40,000 sq ft enquiries" must pass. */
const neutral = (line) =>
  line
    .replace(/https?:\/\/\S+|(?<=^|[\s(`"'])\/[\w/-]+/g, " URL ")
    .replace(/\b20\d\d-\d\d(?:-\d\d)?\b/g, " DATE ")
    .replace(/\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b(?:\s+20\d\d)?/gi, " DATE ")
    .replace(/\b(?:19|20)\d\d\b(?!\s*(?:clicks|impressions|sessions|users|visits|visitors|enquiries|leads))/gi, " YEAR ")
    .replace(/₹\s?[\d,.]+(?:\s*[-–to]+\s*₹?\s?[\d,.]+)?\s*(?:cr(?:ore)?s?|lakhs?|k)?\b/gi, " PRICE ")
    .replace(
      /\b\d[\d,.]*\+?(?:\s*(?:-|–|or|to|and)\s*\d[\d,.]*)?[\s-]*(?:bhk|bedrooms?|(?:(?:million|mn|lakh|crore)\s+)?sq\.?\s*(?:ft|yd|yards?|m|metres?|feet)\.?|acres?|storeys?|floors?|towers?|lifts?|seats?|desks?|professionals?|jobs?|companies|kv|mw|km|metres?|m|minutes?|days?|weeks?|months?|years?|hours?|words?|characters?|faqs?|questions?|sections?|tables?|links?|pages?|changes?)(?![a-z])/gi,
      " SIZE ",
    );

export function isPrivate(line, strict = true) {
  const text = neutral(line);
  return (strict ? STRICT_PATTERNS : SITE_PATTERNS).some((pattern) => pattern.test(text));
}

const SECRET = /-----BEGIN [A-Z ]*PRIVATE KEY|sk-ant-[\w-]{10}|\bgh[pousr]_\w{20}|github_pat_\w{20}|xkeysib-\w{16}|\bsb_secret_\w{12}|\beyJ[\w-]{20,}\.eyJ[\w-]{20}|\bAIza[\w-]{30}|"private_key"\s*:/;

/** Exact figures of 1,000 and above from this week's private data. */
export function largeFigures(...objects) {
  const found = new Set();
  const walk = (value, name) => {
    if (Array.isArray(value)) value.forEach((item) => walk(item, name));
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) walk(v, k);
    else if (typeof value === "number" && value >= 1000 && /clicks|impressions|sessions|eventcount/i.test(name)) found.add(value);
  };
  objects.forEach((object) => walk(object, ""));
  return found;
}
export const quotesFigure = (line, figures) =>
  (neutral(line).match(/(?<![\w.,-])\d{1,3}(?:,\d{2,3})+(?![\w,])|(?<![\w.,-])\d{4,}(?![\w,])/g) ?? []).some((n) => figures.has(Number(n.replace(/,/g, ""))));

function main() {
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64e6 });
  const read = (name) => {
    try {
      return JSON.parse(readFileSync(join(OUT_DIR, name), "utf8"));
    } catch {
      return null;
    }
  };
  const figures = largeFigures(read("search.json"), read("analytics.json"));
  const problems = [];

  for (const file of STRICT_FILES) {
    if (!existsSync(file)) continue;
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (isPrivate(line) || SECRET.test(line) || quotesFigure(line, figures)) problems.push(`${file}:${i + 1}`);
      });
  }

  const changed = new Set(
    [...git("diff", "-z", "--name-only", "--diff-filter=d", "HEAD").split("\0"), ...git("ls-files", "-z", "--others", "--exclude-standard").split("\0")].filter(
      (file) => file && !STRICT_FILES.includes(file) && !SKIP.some((pattern) => pattern.test(file)) && /\.(md|mdx|txt|tsx?|m?js|json|css|csv|html|ya?ml)$/i.test(file),
    ),
  );
  for (const file of changed) {
    let before = "";
    try {
      before = git("show", `HEAD:${file}`);
    } catch {
      // new file
    }
    const old = new Set(before.split("\n").map((line) => line.trim()));
    const oldText = before.replace(/\s+/g, " ");
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (old.has(line.trim())) return;
        // An edited line may keep wording that was already published.
        const fresh = line.split(/(?<=[.;|,])\s+/).filter((part) => !oldText.includes(part.replace(/\s+/g, " ").trim())).join(" ");
        if (SECRET.test(line) || isPrivate(fresh, false)) problems.push(`${file}:${i + 1}`);
      });
  }

  if (problems.length) {
    console.error("[private-numbers] FAIL: possible private figures in public text. Describe them in words:");
    for (const problem of problems) console.error(`  ${problem}`);
    process.exit(1);
  }
  console.log("[private-numbers] PASS");
}

if (import.meta.url === `file://${process.argv[1]}`) main();
