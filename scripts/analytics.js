// Google Analytics for this website only. It counts:
//   page views      sent by Google's tag
//   generate_lead   an enquiry the server accepted (lead_source: contact_form or popup)
//   phone_click     a tap on the phone number
// It only listens to the page. It never reads or sends what a visitor types, and a
// failure here cannot affect the forms. Test: node scripts/test-seo-analytics.mjs
(function () {
  'use strict';
  var ID = 'G-8TKPR20FTL';
  // Test builds and local copies must not be counted.
  if (window.location.hostname !== 'www.millionmindstechcity.in') return;

  // A queue of its own, so the homepage's older "dataLayer" notes are not mixed in.
  window.mmAnalytics = window.mmAnalytics || [];
  function gtag() { window.mmAnalytics.push(arguments); }

  var noAds = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
  gtag('consent', 'default', Object.assign({ analytics_storage: 'granted' }, noAds));
  // No analytics cookies where the law asks for permission first: EU, EEA, UK, Switzerland.
  gtag('consent', 'default', Object.assign({
    analytics_storage: 'denied',
    region: ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV',
      'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH']
  }, noAds));
  gtag('js', new Date());
  gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false });

  var tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID + '&l=mmAnalytics';
  document.head.appendChild(tag);

  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a[href^="tel:"]');
    if (link) gtag('event', 'phone_click');
  });

  // On the other pages the form is behind a small card, and its script announces an
  // accepted enquiry. The homepage makes the same announcement but is counted below.
  var form = document.getElementById('contactForm');
  var complete = document.getElementById('contactComplete');
  if (!form) {
    document.addEventListener('mg-enquiry-accepted', function () {
      gtag('event', 'generate_lead', { lead_source: 'popup' });
    });
    return;
  }

  // Both homepage forms swap the enquiry form for the "contactComplete" message once
  // the server has accepted the enquiry. The contact form also announces it first.
  if (!complete || !complete.hidden || !window.MutationObserver) return;
  var source = 'popup';
  form.addEventListener('mg-contact-submission-finished', function (event) {
    if (event.detail) source = 'contact_form';
  });
  var watcher = new MutationObserver(function () {
    if (complete.hidden) return;
    watcher.disconnect();
    gtag('event', 'generate_lead', { lead_source: source });
  });
  watcher.observe(complete, { attributes: true, attributeFilter: ['hidden'] });
})();
