// Generated from index.html by scripts/enquiry-popup-build.mjs. Do not edit by hand.
(function () {
  "use strict";
  var style = document.createElement("style");
  style.textContent = "\n  body.mg-locked { overflow: hidden !important; }\n  #mg-otp-gate[hidden], #mg-otp-gate [hidden] { display: none !important; }\n  .mg-honeypot { position: absolute !important; width: 1px !important; height: 1px !important; overflow: hidden !important; clip-path: inset(50%); white-space: nowrap !important; }\n  #mg-otp-gate {\n    position: fixed;\n    inset: 0;\n    z-index: 2147483647;\n    display: flex;\n    padding: max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));\n    overflow-y: auto;\n    overscroll-behavior: contain;\n    background: rgb(10 21 38 / 76%);\n    backdrop-filter: blur(5px);\n    -webkit-backdrop-filter: blur(5px);\n    animation: mgFadeIn 220ms ease-out both;\n  }\n  @keyframes mgFadeIn { from { opacity: 0; } to { opacity: 1; } }\n  .mg-gate-card {\n    width: min(540px, 100%);\n    min-width: 0;\n    margin: auto;\n    border: 1px solid var(--glass-stroke);\n    border-radius: 20px;\n    overflow: hidden;\n    background: var(--brand-white);\n    box-shadow: 0 24px 72px rgb(0 0 0 / 30%);\n    animation: mgSlideUp 320ms cubic-bezier(.22,1,.36,1) both;\n  }\n  @keyframes mgSlideUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }\n  .mg-gate-header {\n    background: linear-gradient(135deg, var(--brand-navy-panel), var(--brand-navy));\n    box-shadow: var(--glass-highlight);\n    padding: 10px 22px 10px 28px;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 1rem;\n  }\n  .mg-gate-logo {\n    font-size: 0.95rem;\n    font-weight: 800;\n    color: #fff;\n    letter-spacing: 0.05em;\n    text-transform: uppercase;\n    line-height: 1.3;\n  }\n  .mg-gate-logo span { color: var(--brand-blue-light); }\n  .mg-close {\n    display: grid;\n    place-items: center;\n    flex: 0 0 44px;\n    min-height: 44px;\n    border: 0;\n    border-radius: 8px;\n    background: transparent;\n    color: var(--brand-white);\n    font-family: inherit;\n    font-size: 1.65rem;\n    line-height: 1;\n    cursor: pointer;\n  }\n  .mg-close:hover { background: rgb(255 255 255 / 12%); }\n  .mg-gate-body { padding: 24px 28px; }\n  .mg-step { animation: mgSlideUp 260ms cubic-bezier(.22,1,.36,1) both; }\n  .mg-step-label {\n    margin: 0 0 6px;\n    color: var(--brand-blue-dark);\n    font-size: .75rem;\n    font-weight: 700;\n  }\n  .mg-gate-title {\n    margin: 0 0 5px;\n    color: var(--brand-ink);\n    font-size: clamp(1.18rem, 4.5vw, 1.44rem);\n    font-weight: 800;\n    line-height: 1.25;\n    letter-spacing: -0.01em;\n  }\n  .mg-gate-title:focus { outline: none; }\n  .mg-gate-subtitle {\n    margin: 0 0 16px;\n    color: var(--brand-muted);\n    font-size: .89rem;\n    line-height: 1.5;\n  }\n  .mg-grid {\n    display: grid;\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n    gap: 12px;\n  }\n  .mg-field {\n    display: block;\n    color: var(--brand-muted);\n    min-width: 0;\n    font-size: .8rem;\n    font-weight: 700;\n  }\n  .mg-field input,\n  .mg-field select {\n    width: 100%;\n    box-sizing: border-box;\n    min-height: 44px;\n    margin-top: 5px;\n    border: 1px solid var(--brand-line);\n    border-radius: 8px;\n    padding: 9px 11px;\n    background: var(--brand-surface);\n    color: var(--brand-ink);\n    font: inherit;\n    font-size: 0.88rem;\n    letter-spacing: 0;\n    text-transform: none;\n    outline: none;\n    transition: border-color 0.18s, box-shadow 0.18s, background 0.18s;\n  }\n  .mg-field select {\n    appearance: none;\n    background-image: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='11' height='7' viewBox='0 0 11 7'%3E%3Cpath d='M1 1l4.5 4.5L10 1' stroke='%231c75b7' stroke-width='1.7' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\");\n    background-repeat: no-repeat;\n    background-position: calc(100% - 11px) center;\n    background-color: var(--brand-surface);\n    padding-right: 30px;\n  }\n  .mg-field input:focus,\n  .mg-field select:focus,\n  .mg-phone-wrap:focus-within {\n    border-color: var(--brand-blue);\n    box-shadow: 0 0 0 3px color-mix(in srgb, var(--brand-blue) 20%, transparent);\n    background-color: var(--brand-white);\n  }\n  .mg-phone-wrap {\n    display: flex;\n    align-items: stretch;\n    margin-top: 5px;\n    border: 1px solid var(--brand-line);\n    border-radius: 8px;\n    background: var(--brand-surface);\n    overflow: hidden;\n    transition: border-color 0.18s, box-shadow 0.18s;\n  }\n  .mg-phone-prefix {\n    display: grid;\n    place-items: center;\n    flex: 0 0 48px;\n    border-right: 1px solid var(--brand-line);\n    background-color: var(--brand-surface-muted);\n  }\n  .mg-phone-wrap input {\n    margin: 0;\n    border: 0;\n    border-radius: 0;\n    background: transparent;\n    flex: 1;\n    min-width: 0;\n  }\n  .mg-phone-wrap input:focus { box-shadow: none; }\n  .mg-primary-btn {\n    width: 100%;\n    min-height: 46px;\n    margin-top: 16px;\n    border: 0;\n    border-radius: 10px;\n    padding: 10px 16px;\n    background: linear-gradient(rgb(255 255 255 / 13%), transparent), var(--brand-gradient);\n    color: #fff;\n    text-shadow: 0 1px 2px var(--brand-navy);\n    box-shadow: 0 8px 22px rgba(13,27,46,0.22);\n    font-weight: 700;\n    font-size: .95rem;\n    cursor: pointer;\n    transition: background 0.2s, transform 0.15s, box-shadow 0.2s;\n    font-family: inherit;\n  }\n  .mg-primary-btn:hover:not(:disabled) { background: var(--brand-blue-dark); transform: translateY(-1px); box-shadow: 0 12px 30px rgba(13,27,46,0.3); }\n  .mg-primary-btn:disabled { opacity: .85; cursor: wait; box-shadow: none; }\n  #mg-otp-gate button[aria-busy=\"true\"]::before {\n    content: \"\";\n    display: inline-block;\n    width: .85em;\n    height: .85em;\n    margin-right: .6em;\n    border: 2px solid currentColor;\n    border-right-color: transparent;\n    border-radius: 50%;\n    vertical-align: -.1em;\n    animation: mgSpin 720ms linear infinite;\n  }\n  @keyframes mgSpin { to { transform: rotate(1turn); } }\n  .mg-otp-step, .mg-success-step { text-align: center; }\n  .mg-code-field { display: block; max-width: 260px; margin: 0 auto; text-align: left; }\n  .mg-code-field .mg-code-input {\n    min-height: 56px;\n    text-align: center;\n    font: 700 1.4rem/1.2 ui-monospace, monospace;\n    letter-spacing: .18em;\n    padding-inline-start: calc(11px + .18em);\n  }\n  .mg-otp-actions {\n    display: flex;\n    flex-wrap: wrap;\n    justify-content: space-between;\n    gap: 0 10px;\n    margin-top: 4px;\n  }\n  .mg-text-btn {\n    min-height: 44px;\n    border: 0;\n    padding: 6px 4px;\n    background: transparent;\n    color: var(--brand-blue-dark);\n    cursor: pointer;\n    font: inherit;\n    font-size: .84rem;\n    font-weight: 700;\n  }\n  .mg-text-btn:hover:not(:disabled) { text-decoration: underline; }\n  .mg-text-btn:disabled { color: var(--brand-muted); cursor: default; }\n  .mg-success-icon {\n    display: grid;\n    place-items: center;\n    width: 56px;\n    height: 56px;\n    margin: 0 auto 14px;\n    border-radius: 50%;\n    background: color-mix(in srgb, var(--brand-green) 15%, var(--brand-white));\n    color: var(--brand-green-dark);\n    animation: mgVerified 350ms cubic-bezier(.18,.8,.35,1.25) both;\n  }\n  .mg-success-icon::after {\n    content: \"\";\n    width: 20px;\n    height: 11px;\n    border: solid currentColor;\n    border-width: 0 0 3px 3px;\n    transform: translateY(-2px) rotate(-45deg);\n  }\n  @keyframes mgVerified { from { opacity: 0; transform: scale(.65); } to { opacity: 1; transform: scale(1); } }\n  .mg-consent { margin: 9px 0 0; text-align: center; color: var(--brand-muted); font-size: .74rem; line-height: 1.45; }\n  .mg-gate-error { margin: 10px 0 0; color: #a32b24; font-size: .86rem; font-weight: 600; }\n  .mg-gate-error:empty { margin: 0; }\n  @media (max-width: 620px) {\n    .mg-gate-header { padding: 4px 10px 4px 16px; }\n    .mg-gate-body { padding: 17px 16px 18px; }\n    .mg-grid { gap: 8px 10px; }\n    .mg-grid > :not(.mg-field-name) { grid-column: 1 / -1; }\n    .mg-field input, .mg-field select { font-size: 1rem; }\n  }\n  @media (prefers-reduced-motion: reduce) {\n    #mg-otp-gate, .mg-gate-card, .mg-step, .mg-success-icon,\n    #mg-otp-gate button[aria-busy=\"true\"]::before { animation: none; }\n    #mg-otp-gate * { transition: none; }\n  }\n\n  .mg-card[hidden] { display: none; }\n  .mg-card {\n    position: fixed;\n    right: max(12px, env(safe-area-inset-right));\n    bottom: max(12px, env(safe-area-inset-bottom));\n    z-index: 50;\n    display: flex;\n    align-items: center;\n    gap: 12px;\n    width: min(410px, calc(100% - 24px));\n    padding: 10px 6px 10px 16px;\n    border: 1px solid var(--glass-stroke);\n    border-radius: 16px;\n    background: linear-gradient(135deg, var(--brand-navy-panel), var(--brand-navy));\n    color: var(--brand-white);\n    box-shadow: 0 12px 36px rgb(0 0 0 / 28%);\n    animation: mgSlideUp 320ms cubic-bezier(.22,1,.36,1) both;\n  }\n  .mg-card-text { flex: 1; min-width: 0; line-height: 1.35; }\n  .mg-card-text strong, .mg-card-text span { display: block; }\n  .mg-card-text strong { font-size: .95rem; }\n  .mg-card-text span { font-size: .8rem; opacity: .85; }\n  .mg-card button { min-height: 44px; border: 0; color: var(--brand-white); font: inherit; cursor: pointer; }\n  .mg-card .mg-card-open { padding: 8px 16px; border-radius: 10px; background: linear-gradient(rgb(255 255 255 / 13%), transparent), var(--brand-gradient); font-size: .88rem; font-weight: 700; text-shadow: 0 1px 2px var(--brand-navy); white-space: nowrap; }\n  .mg-card .mg-card-close { flex: 0 0 44px; border-radius: 8px; background: transparent; font-size: 1.5rem; line-height: 1; }\n  .mg-card .mg-card-close:hover { background: rgb(255 255 255 / 12%); }\n  .mg-card-shown .site-footer { padding-bottom: 110px; }\n  @media (prefers-reduced-motion: reduce) { .mg-card { animation: none; } }\n  @media print { .mg-card { display: none; } }\n";
  document.head.appendChild(style);
  document.body.insertAdjacentHTML("beforeend", "\n<section id=\"mg-enquiry-card\" class=\"mg-card\" aria-label=\"Leasing enquiry\" data-nosnippet hidden>\n  <div class=\"mg-card-text\"><strong>Looking for a space?</strong><span>Tell us what you need.</span></div>\n  <button class=\"mg-card-open\" id=\"mg-card-open\" type=\"button\">Enquire now</button>\n  <button class=\"mg-card-close\" id=\"mg-card-close\" type=\"button\" aria-label=\"Close and continue reading\">×</button>\n</section><section data-nosnippet id=\"mg-otp-gate\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Leasing enquiry\" hidden>\n  <div class=\"mg-gate-card\">\n    <div class=\"mg-gate-header\">\n      <div class=\"mg-gate-logo\">Million <span>Minds</span> Tech City</div>\n      <button class=\"mg-close\" id=\"mg-continue-browsing\" type=\"button\" aria-label=\"Close enquiry and continue browsing\">×</button>\n    </div>\n    <div class=\"mg-gate-body\">\n      <div id=\"mg-details-step\" class=\"mg-step\">\n        <p class=\"mg-step-label\">Step 1 of 2</p>\n        <h2 class=\"mg-gate-title\" id=\"mg-details-title\" tabindex=\"-1\">Tell us what space you need</h2>\n        <p class=\"mg-gate-subtitle\">Tell us what you need and how to reach you.</p>\n        <form id=\"mg-details-form\">\n          <label class=\"mg-honeypot\" aria-hidden=\"true\">Website\n            <input type=\"text\" name=\"website\" tabindex=\"-1\" autocomplete=\"off\">\n          </label>\n          <div class=\"mg-grid\">\n            <label class=\"mg-field\">Requirement\n              <select name=\"requirement\" id=\"mg-requirement\" required>\n                <option value=\"\" selected disabled hidden>Select Requirement</option>\n                <option value=\"Office Space\">Office Space</option>\n                <option value=\"Retail / F&amp;B\">Retail / F&amp;B</option>\n                <option value=\"Showroom Space\">Showroom Space</option>\n                <option value=\"Hospitality Enquiry\">Hospitality Enquiry</option>\n              </select>\n            </label>\n            <label class=\"mg-field\">Budget (INR)\n              <select name=\"budget\" required>\n                <option value=\"\" selected disabled hidden>Select Budget</option>\n                <option value=\"Rs 2 Cr - Rs 3 Cr\">&#8377;2 Cr – &#8377;3 Cr</option>\n                <option value=\"Rs 4 Cr - Rs 5 Cr\">&#8377;4 Cr – &#8377;5 Cr</option>\n                <option value=\"Rs 6 Cr - Rs 7 Cr\">&#8377;6 Cr – &#8377;7 Cr</option>\n                <option value=\"Rs 8 Cr - Rs 10 Cr\">&#8377;8 Cr – &#8377;10 Cr</option>\n                <option value=\"Rs 10 Cr+\">&#8377;10 Cr+</option>\n              </select>\n            </label>\n            <label class=\"mg-field mg-field-name\">First Name\n              <input type=\"text\" name=\"first_name\" autocomplete=\"given-name\" required>\n            </label>\n            <label class=\"mg-field mg-field-name\">Last Name\n              <input type=\"text\" name=\"last_name\" autocomplete=\"family-name\" required>\n            </label>\n            <label class=\"mg-field\">Email Address\n              <input type=\"email\" name=\"email\" placeholder=\"your@email.com\" autocomplete=\"email\" required>\n            </label>\n            <div class=\"mg-field\">\n              <label for=\"mg-phone\">Phone Number</label>\n              <div class=\"mg-phone-wrap\">\n                <span class=\"mg-phone-prefix\" id=\"mg-phone-prefix\">+91</span>\n                <input type=\"hidden\" name=\"country_code\" value=\"+91\">\n                <input id=\"mg-phone\" type=\"tel\" name=\"phone\" inputmode=\"numeric\" autocomplete=\"tel-national\" aria-describedby=\"mg-phone-prefix\" placeholder=\"10-digit number\" required>\n              </div>\n            </div>\n          </div>\n          <p class=\"mg-gate-error\" id=\"mg-details-error\" aria-live=\"polite\"></p>\n          <button class=\"mg-primary-btn\" id=\"mg-send-otp\" type=\"submit\">Send verification code</button>\n          <p class=\"mg-consent\">By continuing, you agree to receive property updates by call, SMS and email.</p>\n        </form>\n      </div>\n      <div id=\"mg-otp-step\" class=\"mg-step mg-otp-step\" hidden>\n        <p class=\"mg-step-label\">Step 2 of 2</p>\n        <h2 class=\"mg-gate-title\" id=\"mg-otp-title\" tabindex=\"-1\">Verify your phone number</h2>\n        <p class=\"mg-gate-subtitle\" id=\"mg-otp-instructions\">Enter the 6-digit code sent to <strong id=\"mg-phone-label\"></strong>.</p>\n        <form id=\"mg-otp-form\">\n          <label class=\"mg-field mg-code-field\">Verification code\n            <input class=\"mg-code-input\" type=\"text\" name=\"otp\" inputmode=\"numeric\" autocomplete=\"one-time-code\" aria-describedby=\"mg-otp-instructions mg-otp-error\" placeholder=\"000000\" required>\n          </label>\n          <p class=\"mg-gate-error\" id=\"mg-otp-error\" aria-live=\"polite\"></p>\n          <button class=\"mg-primary-btn\" id=\"mg-verify-otp\" type=\"submit\">Verify phone number</button>\n          <div class=\"mg-otp-actions\">\n            <button class=\"mg-text-btn\" id=\"mg-change-phone\" type=\"button\">Change details</button>\n            <button class=\"mg-text-btn\" id=\"mg-resend-otp\" type=\"button\">Resend code</button>\n          </div>\n        </form>\n      </div>\n      <div id=\"mg-success-step\" class=\"mg-step mg-success-step\" hidden>\n        <span class=\"mg-success-icon\" aria-hidden=\"true\"></span>\n        <h2 class=\"mg-gate-title\" id=\"mg-success-title\" tabindex=\"-1\">Phone verified</h2>\n        <p class=\"mg-gate-subtitle\">Your details have been sent to our leasing team.</p>\n        <button class=\"mg-primary-btn\" id=\"mg-finish\" type=\"button\">Continue browsing</button>\n      </div>\n    </div>\n  </div>\n</section>");
})();
(function () {
  "use strict";
  // The form comes after 15 seconds on the website, counted over all pages of a visit.
  var popupDelay = 15000;
  var timeStorageKey = "mg_v1_time_on_site";
  var leadStorageKey = "mg_v1_lead_submitted";
  var body = document.body;
  var gate = document.getElementById("mg-otp-gate");
  var galleryDialog = document.getElementById("lightbox");
  // Only on the other pages: a small card that opens this form (scripts/enquiry-popup-build.mjs).
  var card = document.getElementById("mg-enquiry-card");
  var site = document.getElementById("mg-site-content");
  var background = site ? [site] : Array.from(body.children).filter(function (part) { return part !== gate; });
  var contactForm = document.getElementById("contactForm");
  var contactComplete = document.getElementById("contactComplete");
  var contactSubmitButton = contactForm && contactForm.querySelector(".form-submit");
  var detailsStep = document.getElementById("mg-details-step");
  var otpStep = document.getElementById("mg-otp-step");
  var successStep = document.getElementById("mg-success-step");
  var detailsForm = document.getElementById("mg-details-form");
  var otpForm = document.getElementById("mg-otp-form");
  var otpInput = otpForm.elements.otp;
  var sendBtn = document.getElementById("mg-send-otp");
  var verifyBtn = document.getElementById("mg-verify-otp");
  var detailsError = document.getElementById("mg-details-error");
  var continueBtn = document.getElementById("mg-continue-browsing");
  var otpError = document.getElementById("mg-otp-error");
  var phoneLabel = document.getElementById("mg-phone-label");
  var changeBtn = document.getElementById("mg-change-phone");
  var resendBtn = document.getElementById("mg-resend-otp");
  var finishBtn = document.getElementById("mg-finish");
  var acceptedLead = null;
  var challenge = "";
  var requestPending = false;
  var resendSeconds = 0;
  var resendTimer = null;
  var returnFocus = null;
  var popupDeferred = false;
  var popupTimer = null;
  var arrivedAt = 0;

  function requestJson(url, payload) {
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timeout = controller ? window.setTimeout(function () { controller.abort(); }, 15000) : null;
    var options = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    };
    if (controller) options.signal = controller.signal;
    return fetch(url, options).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok || data.ok !== true) throw new Error(data.error || "Something went wrong. Please try again.");
        return data;
      });
    }).catch(function (err) {
      if (err && err.name === "AbortError") throw new Error("The request timed out. Please check your connection and try again.");
      throw err;
    }).finally(function () {
      if (timeout) window.clearTimeout(timeout);
    });
  }

  function hasSubmittedLead() {
    try { return localStorage.getItem(leadStorageKey) === "1"; } catch (e) { return false; }
  }

  function showSubmittedEnquiry() {
    if (!contactForm || !contactComplete) return;
    contactForm.hidden = true;
    contactComplete.hidden = false;
  }

  // counted: our server has already told the visitor counter (scripts/analytics.js).
  function rememberLead(source, counted) {
    try { localStorage.setItem(leadStorageKey, "1"); } catch (e) {}
    showSubmittedEnquiry();
    document.dispatchEvent(new CustomEvent("mg-enquiry-accepted", { detail: { source: source, counted: counted === true } }));
  }

  function isGateOpen() {
    return !gate.hidden && body.contains(gate);
  }

  function prefillEnquiry(details) {
    if (!contactForm || !details) return;
    var interestValues = {
      "Office Space": "office",
      "Retail / F&B": "retail",
      "Showroom Space": "showroom",
      "Hospitality Enquiry": "hospitality"
    };
    var fields = {
      "#fname": details.first_name + " " + details.last_name,
      "#phone": details.country_code + " " + details.phone,
      "#email": details.email,
      "#interest": interestValues[details.requirement],
      "#message": "Requirement: " + details.requirement + "\nBudget: " + details.budget
    };
    Object.keys(fields).forEach(function (selector) {
      var field = contactForm.querySelector(selector);
      if (field && !field.value.trim() && fields[selector]) field.value = fields[selector];
    });
  }

  function closeGate() {
    clearInterval(resendTimer);
    acceptedLead = null;
    challenge = "";
    body.classList.remove("mg-locked");
    background.forEach(function (part) { part.inert = false; });
    gate.remove();
    hideCard();
    if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
  }

  function dismissGate() {
    try { sessionStorage.setItem("mg_v1_dismissed", "1"); } catch (e) {}
    prefillEnquiry(acceptedLead);
    closeGate();
  }

  function showStep(step) {
    detailsStep.hidden = step !== detailsStep;
    otpStep.hidden = step !== otpStep;
    successStep.hidden = step !== successStep;
    gate.scrollTop = 0;
    var heading = step.querySelector(".mg-gate-title");
    if (heading) heading.focus({ preventScroll: true });
  }

  function showGate() {
    if (!gate || !document.body.contains(gate)) return;
    if (!gate.hidden || alreadyHandled()) return;
    if (galleryDialog && galleryDialog.open) {
      galleryDialog.addEventListener("close", showGate, { once: true });
      return;
    }
    if (contactSubmitButton && contactSubmitButton.disabled) {
      popupDeferred = true;
      return;
    }
    if (card) {
      card.hidden = false;
      body.classList.add("mg-card-shown");
    } else openGate();
  }

  function hideCard() {
    if (!card) return;
    card.hidden = true;
    body.classList.remove("mg-card-shown");
  }

  function openGate() {
    if (isGateOpen()) return;
    returnFocus = document.activeElement;
    hideCard();
    gate.hidden = false;
    body.classList.add("mg-locked");
    background.forEach(function (part) { part.inert = true; });
    window.requestAnimationFrame(function () {
      if (isGateOpen()) showStep(detailsStep);
    });
  }

  gate.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      event.preventDefault();
      dismissGate();
      return;
    }
    if (event.key !== "Tab") return;
    var controls = Array.from(gate.querySelectorAll(
      'button:not(:disabled), select:not(:disabled), input:not(:disabled):not([type="hidden"]):not([tabindex="-1"])'
    )).filter(function (control) { return control.getClientRects().length > 0; });
    var first = controls[0];
    var last = controls[controls.length - 1];
    if (event.shiftKey && first && (document.activeElement === first || !controls.includes(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && last && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  // Never show again after either lead form succeeds. "Continue browsing" only skips this browser session.
  function alreadyHandled() {
    try {
      return hasSubmittedLead() ||
        localStorage.getItem("mg_v1_unlocked") === "1" ||
        sessionStorage.getItem("mg_v1_dismissed") === "1";
    } catch (e) { return false; }
  }
  if (hasSubmittedLead()) showSubmittedEnquiry();

  function timeOnSite() {
    try { return Math.max(0, Number(sessionStorage.getItem(timeStorageKey)) || 0); } catch (e) { return 0; }
  }
  function startPopupTimer() {
    arrivedAt = Date.now();
    // Someone sent straight to the enquiry form gets the full time to use it.
    var before = window.location.hash === "#contact" ? 0 : timeOnSite();
    popupTimer = window.setTimeout(showGate, Math.max(1000, popupDelay - before));
  }
  if (!alreadyHandled()) startPopupTimer();
  window.addEventListener("pagehide", function () {
    if (!arrivedAt) return;
    try { sessionStorage.setItem(timeStorageKey, String(timeOnSite() + Date.now() - arrivedAt)); } catch (e) {}
    arrivedAt = 0;
  });
  // The browser's Back button can bring a page back exactly as it was left.
  window.addEventListener("pageshow", function (event) {
    if (!event.persisted) return;
    window.clearTimeout(popupTimer);
    if (alreadyHandled()) hideCard();
    else startPopupTimer();
  });
  if (card) {
    document.getElementById("mg-card-open").addEventListener("click", openGate);
    document.getElementById("mg-card-close").addEventListener("click", dismissGate);
  }

  if (contactForm) contactForm.addEventListener("mg-contact-submission-finished", function (event) {
    if (event.detail) {
      rememberLead("contact_form", event.detail.counted);
      closeGate();
    } else if (popupDeferred) {
      // Give the visitor time to read the error and retry the enquiry.
      popupDeferred = false;
      window.setTimeout(showGate, popupDelay);
    }
  });

  function collectLead() {
    detailsError.textContent = "";
    var data = new FormData(detailsForm);
    var requirement = String(data.get("requirement") || "").trim();
    var phone = String(data.get("phone") || "").replace(/\D/g, "");
    if (phone.length === 12 && phone.startsWith("91")) phone = phone.slice(2);
    var details = {
      requirement: requirement,
      budget: String(data.get("budget") || "").trim(),
      first_name: String(data.get("first_name") || "").trim(),
      last_name: String(data.get("last_name") || "").trim(),
      email: String(data.get("email") || "").trim(),
      country_code: String(data.get("country_code") || "+91").trim(),
      phone: phone,
      website: String(data.get("website") || "")
    };
    if (!details.requirement || !details.budget || !details.first_name || !details.last_name || !details.email || !details.phone) {
      detailsError.textContent = "Please complete all required fields.";
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email)) {
      detailsError.textContent = "Please enter a valid email address.";
      return false;
    }
    if (!/^\d{10}$/.test(details.phone)) {
      detailsError.textContent = "Please enter a valid 10-digit phone number.";
      return false;
    }
    return details;
  }

  function updateControls() {
    sendBtn.disabled = requestPending;
    verifyBtn.disabled = requestPending;
    changeBtn.disabled = requestPending;
    resendBtn.disabled = requestPending || resendSeconds > 0;
    if (resendBtn.getAttribute("aria-busy") !== "true") {
      resendBtn.textContent = resendSeconds > 0 ? "Resend in " + resendSeconds + "s" : "Resend code";
    }
  }

  function startResendCooldown() {
    var deadline = Date.now() + 30000;
    clearInterval(resendTimer);
    resendSeconds = 30;
    updateControls();
    resendTimer = setInterval(function () {
      resendSeconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      if (resendSeconds === 0) clearInterval(resendTimer);
      updateControls();
    }, 500);
  }

  function startRequest(button, label) {
    requestPending = true;
    button.setAttribute("aria-busy", "true");
    button.textContent = label;
    updateControls();
  }

  function finishRequest(button, label) {
    requestPending = false;
    button.removeAttribute("aria-busy");
    button.textContent = label;
    updateControls();
  }

  function sendOtp(details, button, errorTarget) {
    var isResend = button === resendBtn;
    startRequest(button, "Sending code…");
    errorTarget.textContent = "";
    return requestJson("/api/request-otp", details)
      .then(function (result) {
        if (!result.challenge) throw new Error("OTP could not be started. Please try again.");
        if (!isGateOpen()) {
          prefillEnquiry(details);
          return;
        }
        acceptedLead = details;
        challenge = result.challenge;
        phoneLabel.textContent = details.country_code + " " + details.phone;
        otpError.textContent = "";
        otpForm.reset();
        if (isResend) otpInput.focus();
        else showStep(otpStep);
        startResendCooldown();
      })
      .catch(function (err) {
        if (isGateOpen()) errorTarget.textContent = err.message || "Could not send the code.";
      })
      .finally(function () {
        finishRequest(button, isResend ? "Resend code" : "Send verification code");
      });
  }

  detailsForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (requestPending) return;
    var details = collectLead();
    if (details) sendOtp(details, sendBtn, detailsError);
  });

  continueBtn.addEventListener("click", dismissGate);
  finishBtn.addEventListener("click", closeGate);

  otpInput.addEventListener("input", function () {
    otpInput.value = otpInput.value.replace(/\D/g, "").slice(0, 6);
    otpError.textContent = "";
  });

  otpForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (requestPending || !challenge) return;
    otpError.textContent = "";
    var code = String(new FormData(otpForm).get("otp") || "").trim();
    if (!/^\d{6}$/.test(code)) {
      otpError.textContent = "Please enter the 6-digit OTP.";
      otpInput.focus();
      return;
    }
    startRequest(verifyBtn, "Verifying…");
    requestJson("/api/verify-otp", { challenge: challenge, otp: code })
      .then(function (result) {
        rememberLead("popup", result.counted);
        if (!isGateOpen()) return;
        prefillEnquiry(acceptedLead);
        acceptedLead = null;
        challenge = "";
        clearInterval(resendTimer);
        showStep(successStep);
      })
      .catch(function (err) {
        if (!isGateOpen()) return;
        otpError.textContent = err.message || "Verification failed.";
        otpInput.focus();
        otpInput.select();
      })
      .finally(function () {
        finishRequest(verifyBtn, "Verify phone number");
      });
  });

  resendBtn.addEventListener("click", function () {
    if (acceptedLead && !requestPending && resendSeconds === 0) sendOtp(acceptedLead, resendBtn, otpError);
  });

  changeBtn.addEventListener("click", function () {
    if (requestPending) return;
    clearInterval(resendTimer);
    resendSeconds = 0;
    acceptedLead = null;
    challenge = "";
    otpError.textContent = "";
    updateControls();
    showStep(detailsStep);
  });
})();
