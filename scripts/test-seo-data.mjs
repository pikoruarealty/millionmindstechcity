// Tests how searches are sorted and turned into a to-do list. All figures are made up.
//   node scripts/test-seo-data.mjs
import { intentOf, opportunities } from './seo-data-pull.mjs';

const EXPECTED = {
  'million minds tech city': 'brand',
  'mmtc ahmedabad': 'brand',
  'm one office space': 'brand',
  'office space for rent in ahmedabad': 'office',
  'commercial space sg highway': 'office',
  'gcc office ahmedabad': 'gcc',
  'global capability centre gujarat': 'gcc',
  'gujarat gcc policy': 'guide',
  'it park in ahmedabad': 'sez',
  'sez office gujarat': 'sez',
  'sez vs non sez': 'guide',
  'commercial property investment ahmedabad': 'investor',
  'nri commercial property gujarat': 'investor',
  'showroom for rent sg highway': 'showroom',
  'what is grade a office': 'guide',
  'nirma university': 'area or other',
};
const failures = Object.entries(EXPECTED).filter(([q, want]) => intentOf(q) !== want).map(([q, want]) => `"${q}" is ${intentOf(q)}, should be ${want}`);

const row = (query, page, position, impressions, clicks = 0) => ({ query, page, position, impressions, clicks, ctr: clicks / impressions });
const rows = [row('office space ahmedabad', '/a', 12, 90), row('office space ahmedabad', '/b', 18, 40), row('million minds', '/', 2, 60, 9)];
const result = opportunities({
  current: { queryPages: rows, queries: rows, pages: [{ page: '/a', impressions: 90, clicks: 0, ctr: 0, position: 11 }], pageCountries: [] },
  previous: { pages: [{ page: '/a', clicks: 5, impressions: 50 }], queries: [], queryPages: [] },
});
const expect = (ok, label) => ok || failures.push(label);
expect(result.enquiryQueriesNearPageOne.length === 2, 'office searches near page one');
expect(result.severalPagesForOneQuery[0]?.pages.length === 2, 'two pages competing for one search');
expect(result.pagesLosingClicks[0]?.page === '/a', 'page losing clicks');
expect(result.pagesShownButRarelyClicked.length === 1, 'page shown but rarely clicked');

if (failures.length) {
  console.error(`[test-seo-data] FAIL\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`[test-seo-data] PASS: ${Object.keys(EXPECTED).length + 4} cases`);
