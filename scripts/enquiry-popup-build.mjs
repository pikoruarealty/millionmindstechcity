// Makes scripts/enquiry-popup.js: the homepage's enquiry form for every other page.
// The form, its styles and its script are taken from index.html, the only original, so
// the two can never differ. generate-seo-pages.mjs runs this at every build.
//
// The other pages first show a small card at the bottom, because Google can rank a page
// lower when a pop-up covers it. The card opens the same form.

const CARD = `
<section id="mg-enquiry-card" class="mg-card" aria-label="Leasing enquiry" data-nosnippet hidden>
  <div class="mg-card-text"><strong>Looking for a space?</strong><span>Tell us what you need.</span></div>
  <button class="mg-card-open" id="mg-card-open" type="button">Enquire now</button>
  <button class="mg-card-close" id="mg-card-close" type="button" aria-label="Close and continue reading">×</button>
</section>`;

const CARD_STYLE = `
  .mg-card[hidden] { display: none; }
  .mg-card {
    position: fixed;
    right: max(12px, env(safe-area-inset-right));
    bottom: max(12px, env(safe-area-inset-bottom));
    z-index: 50;
    display: flex;
    align-items: center;
    gap: 12px;
    width: min(410px, calc(100% - 24px));
    padding: 10px 6px 10px 16px;
    border: 1px solid var(--glass-stroke);
    border-radius: 16px;
    background: linear-gradient(135deg, var(--brand-navy-panel), var(--brand-navy));
    color: var(--brand-white);
    box-shadow: 0 12px 36px rgb(0 0 0 / 28%);
    animation: mgSlideUp 320ms cubic-bezier(.22,1,.36,1) both;
  }
  .mg-card-text { flex: 1; min-width: 0; line-height: 1.35; }
  .mg-card-text strong, .mg-card-text span { display: block; }
  .mg-card-text strong { font-size: .95rem; }
  .mg-card-text span { font-size: .8rem; opacity: .85; }
  .mg-card button { min-height: 44px; border: 0; color: var(--brand-white); font: inherit; cursor: pointer; }
  .mg-card .mg-card-open { padding: 8px 16px; border-radius: 10px; background: linear-gradient(rgb(255 255 255 / 13%), transparent), var(--brand-gradient); font-size: .88rem; font-weight: 700; text-shadow: 0 1px 2px var(--brand-navy); white-space: nowrap; }
  .mg-card .mg-card-close { flex: 0 0 44px; border-radius: 8px; background: transparent; font-size: 1.5rem; line-height: 1; }
  .mg-card .mg-card-close:hover { background: rgb(255 255 255 / 12%); }
  .mg-card-shown .site-footer { padding-bottom: 110px; }
  @media (prefers-reduced-motion: reduce) { .mg-card { animation: none; } }
  @media print { .mg-card { display: none; } }
`;

export function buildEnquiryPopup(home) {
  const part = (name, pattern) => {
    const found = home.match(pattern)?.[1];
    if (!found) throw new Error(`index.html: ${name} of the enquiry pop-up was not found`);
    return found;
  };
  const style = part('the style', /<style id="mg-otp-gate-style">([\s\S]*?)<\/style>/);
  const form = part('the form', /(<section id="mg-otp-gate"[\s\S]*?<\/section>)/).replace('<section ', '<section data-nosnippet ');
  const script = part('the script', /<script id="mg-otp-gate-script">([\s\S]*?)<\/script>/);
  return `// Generated from index.html by scripts/enquiry-popup-build.mjs. Do not edit by hand.
(function () {
  "use strict";
  var style = document.createElement("style");
  style.textContent = ${JSON.stringify(style + CARD_STYLE)};
  document.head.appendChild(style);
  document.body.insertAdjacentHTML("beforeend", ${JSON.stringify(CARD + form)});
})();
${script.trim()}
`;
}
