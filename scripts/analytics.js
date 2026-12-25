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

  // The form's script announces every enquiry the server accepted, on every page. Our
  // server normally counts it itself, because a browser can block Google
  // (api/_count-enquiry.mjs). Count here only when it did not.
  document.addEventListener('mg-enquiry-accepted', function (event) {
    if (!event.detail.counted) gtag('event', 'generate_lead', { lead_source: event.detail.source });
  });
})();
