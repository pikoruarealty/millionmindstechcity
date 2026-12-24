// Tests scripts/check-private-numbers.mjs with made-up figures. None are real.
//   node scripts/test-private-numbers.mjs
import { isPrivate, largeFigures, quotesFigure } from "./check-private-numbers.mjs";

const MUST_BLOCK = [
  "The GCC page got 987 clicks",
  "Clicks rose from 11 to 22",
  "CTR: 9.9%",
  "| /page | impressions | 98,765 |",
  "1,234 organic impressions last month",
  "a 77% increase in clicks",
  "Average position 9.9 for this search",
  "ranks at 14 for office space searches",
  "99 enquiries came from phones",
  "Enquiries: 42",
  "twelve clicks from the UK",
  "clicks almost doubled",
  "we halved our enquiries",
  "about 60% of visitors use a phone",
  "ChatGPT sent 88 visits",
  "88 phone taps",
  "sessions were around 5,500",
  "1 million impressions",
  "2.5 lakh organic impressions",
  "Impressions reached 1 million",
  "3 thousand clicks",
];
const MUST_PASS = [
  "40,000 sq. ft. enquiries need a clearer next step",
  "About 42,000 sq. ft. of carpet area for visitors to compare",
  "Workspace for more than 1,200 seats, announced on 19 May 2026",
  "The 65 acres and 25 lifts now appear in the visitors section",
  "Shown often but rarely clicked, just off page one",
  "Floors from 5,000 to 42,000 sq. ft., price on request",
  "- **Check on:** 2027-01-28",
  "- **Baseline:** 2026-11-23 to 2026-12-20 in Search Console",
  "Clicks compared with the previous 28 days",
  "Added 5 FAQs and 2 tables for GCC visitors",
  "CTR rewrites for 3 pages",
  "Leads to the enquiry form on /gcc-office-space-ahmedabad",
  "Offices off SG Highway, 8 km from the airport",
  "1.3 million sq. ft. visitors can compare",
  "A Rs 15,000 crore project, explained for visitors",
];
// Normal website wording, checked with the lighter rule used for page content.
const SITE_MUST_PASS = [
  "A typical floor gives about 42,000 sq. ft. of carpet area with a 4.2-metre height",
  "18+ million sq. ft. planned across 65 acres",
  "About 0.85 million sq. ft. leasable; 25 lifts; 16 storeys",
  "An ecosystem for 9,000 professionals and more than 63,000 jobs",
  "DevX reported 84,000 sq. ft. and Incuspaze 60,000 sq. ft. for 1,200 seats",
  "Plan 2 site visits before you decide",
  "Position the reception to face the lift lobby; 3 options are common",
];
const SITE_MUST_BLOCK = ["// winner: 987 clicks / 12,345 impressions", "This guide had 4,321 impressions", "average position 9.9", "over 1 million impressions"];

const failures = [];
const expect = (ok, label) => ok || failures.push(label);
MUST_BLOCK.forEach((line) => expect(isPrivate(line), `should block: ${line}`));
MUST_PASS.forEach((line) => expect(!isPrivate(line), `should pass: ${line}`));
SITE_MUST_PASS.forEach((line) => expect(!isPrivate(line, false), `page content should pass: ${line}`));
SITE_MUST_BLOCK.forEach((line) => expect(isPrivate(line, false), `page content should be blocked: ${line}`));

const figures = largeFigures({ pages: [{ page: "/x", impressions: 98765, clicks: 12 }] });
expect(quotesFigure("We saw 98,765 of them", figures), "exact figure from the data, with a comma");
expect(quotesFigure("We saw 98765 of them", figures), "exact figure from the data");
expect(!quotesFigure("A floor of 98,765 sq. ft.", figures), "a property size that happens to match");

if (failures.length) {
  console.error(`[test-private-numbers] FAIL\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log(`[test-private-numbers] PASS: ${MUST_BLOCK.length + MUST_PASS.length + SITE_MUST_PASS.length + SITE_MUST_BLOCK.length + 3} cases`);
