import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const script = html.match(/<script id="mg-otp-gate-script">([\s\S]*?)<\/script>/)?.[1];
const contactScript = html.match(/\/\/ [^\n]*CONTACT FORM[^\n]*\n([\s\S]*?)\/\/ [^\n]*END CONTACT FORM/)?.[1];
assert.ok(script, 'homepage lead popup script must exist');
assert.ok(contactScript, 'homepage contact form script must exist');
for (const [field, label] of [['requirement', 'Requirement'], ['budget', 'Budget']]) {
  const select = html.match(new RegExp(`<select name="${field}"[^>]* required>\\s*([^\\n]+)`));
  assert.equal(
    select?.[1].trim(),
    `<option value="" selected disabled hidden>Select ${label}</option>`,
    `${label} must start empty and its placeholder must be unavailable in the dropdown`,
  );
}

function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
  };
}

function runPopup({ leadSubmitted = false, legacyUnlocked = false, sessionDismissed = false, contactResponse, verifyResponse } = {}) {
  const classes = new Set();
  const timers = [];
  const requests = [];
  const elements = new Map();
  const localStorage = storage({
    ...(leadSubmitted ? { mg_v1_lead_submitted: '1' } : {}),
    ...(legacyUnlocked ? { mg_v1_unlocked: '1' } : {}),
  });
  const sessionStorage = storage(sessionDismissed ? { mg_v1_dismissed: '1' } : {});

  const makeClassList = () => {
    const names = new Set();
    return {
      add: name => names.add(name),
      remove: name => names.delete(name),
      contains: name => names.has(name),
    };
  };

  const element = id => {
    if (!elements.has(id)) {
      const handlers = new Map();
      const attributes = new Map();
      const node = {
        hidden: ['mg-otp-gate', 'mg-otp-step', 'mg-success-step'].includes(id),
        inert: false,
        disabled: false,
        textContent: '',
        value: '',
        removed: false,
        style: {},
        classList: makeClassList(),
        __values: {},
        addEventListener: (type, handler) => handlers.set(type, handler),
        dispatchEvent: event => handlers.get(event.type)?.(event),
        setAttribute: (name, value) => attributes.set(name, value),
        getAttribute: name => attributes.get(name),
        removeAttribute: name => attributes.delete(name),
        querySelector: selector => id === 'contactForm' ? element(selector) : { focus() {} },
        querySelectorAll: () => [],
        reset() {},
        remove() { node.removed = true; },
        __handlers: handlers,
      };
      if (id === 'mg-otp-form') node.elements = { otp: { value: '', addEventListener() {}, focus() {}, select() {} } };
      elements.set(id, node);
    }
    return elements.get(id);
  };

  const body = {
    classList: { add: name => classes.add(name), remove: name => classes.delete(name) },
    contains: node => node === elements.get('mg-otp-gate') && !node.removed,
  };
  const document = { body, getElementById: element };
  const window = {
    setTimeout: (callback, delay) => { timers.push({ callback, delay }); return timers.length; },
    clearTimeout() {},
    requestAnimationFrame: callback => callback(),
  };
  class FormDataMock {
    constructor(form) { this.values = form.__values; }
    get(key) { return this.values[key] ?? null; }
    entries() { return Object.entries(this.values); }
  }

  const context = {
    document,
    window,
    localStorage,
    sessionStorage,
    CustomEvent,
    FormData: FormDataMock,
    trackSeoEvent() {},
    fetch: async (url, options) => {
      requests.push({ url, options });
      if (url === '/api/submit-lead') return contactResponse;
      if (url === '/api/verify-otp' && verifyResponse) return verifyResponse;
      return { ok: true, json: async () => ({ ok: true, challenge: 'challenge-token' }) };
    },
    setInterval: () => 1,
    clearInterval() {},
  };
  vm.createContext(context);
  vm.runInContext(contactScript, context, { filename: 'homepage-contact-form' });
  vm.runInContext(script, context, { filename: 'mg-otp-gate-script' });

  return { classes, timers, requests, element, localStorage, sessionStorage };
}

const fresh = runPopup();
assert.equal(fresh.timers.length, 1, 'a fresh visitor should get one popup timer');
assert.equal(fresh.timers[0].delay, 15000, 'popup should open 15 seconds after the page script starts');
assert.equal(fresh.element('mg-otp-gate').hidden, true, 'popup should start hidden');
fresh.timers[0].callback();
assert.equal(fresh.element('mg-otp-gate').hidden, false, 'popup should become visible after the timer');
assert.ok(fresh.classes.has('mg-locked'), 'page should lock while the popup is open');
assert.equal(fresh.element('mg-site-content').inert, true, 'background should become inert');

const browsingGallery = runPopup();
browsingGallery.element('lightbox').open = true;
browsingGallery.timers[0].callback();
assert.equal(browsingGallery.element('mg-otp-gate').hidden, true, 'popup must wait while the gallery dialog is open');
browsingGallery.element('lightbox').open = false;
browsingGallery.element('lightbox').dispatchEvent({ type: 'close' });
assert.equal(browsingGallery.element('mg-otp-gate').hidden, false, 'popup can open after the gallery closes');

const returningLead = runPopup({ leadSubmitted: true });
assert.equal(returningLead.timers.length, 0, 'a visitor who already submitted details must not get the popup');

const legacyLead = runPopup({ legacyUnlocked: true });
assert.equal(legacyLead.timers.length, 0, 'visitors saved by the previous popup version must stay suppressed');

const dismissedSession = runPopup({ sessionDismissed: true });
assert.equal(dismissedSession.timers.length, 0, 'continue browsing should suppress the popup for the current session');

const submittedBeforeTimer = runPopup();
submittedBeforeTimer.localStorage.setItem('mg_v1_lead_submitted', '1');
submittedBeforeTimer.timers[0].callback();
assert.equal(submittedBeforeTimer.element('mg-otp-gate').hidden, true, 'a successful lead submitted during the delay must cancel display');

const nextTurn = () => new Promise(resolve => setImmediate(resolve));
for (const accepted of [true, false]) {
  let finishRequest;
  const contactResponse = new Promise(resolve => { finishRequest = resolve; });
  const page = runPopup({ contactResponse });
  for (const [selector, value] of Object.entries({
    '#fname': 'Test Lead',
    '#phone': '9876543210',
    '#email': 'test@example.com',
    '#message': 'Please arrange a consultation.',
  })) {
    page.element(selector).value = value;
  }
  page.element('contactForm').__handlers.get('submit')({ preventDefault() {} });
  assert.equal(page.requests[0]?.url, '/api/submit-lead');
  page.timers[0].callback();
  assert.equal(page.element('mg-otp-gate').hidden, true, 'popup must wait while the enquiry is sending');

  finishRequest({ ok: accepted, json: async () => ({ ok: accepted }) });
  await nextTurn();
  assert.equal(page.element('.form-submit').disabled, false);
  if (accepted) {
    assert.equal(page.localStorage.getItem('mg_v1_lead_submitted'), '1', 'a saved enquiry must suppress future popups');
    assert.equal(page.element('mg-otp-gate').removed, true);
  } else {
    assert.equal(page.localStorage.getItem('mg_v1_lead_submitted'), null, 'a failed enquiry must not suppress future popups');
    assert.equal(page.timers[1]?.delay, 15000, 'after an error, allow time for retry before showing the popup');
    page.timers[1].callback();
    assert.equal(page.element('mg-otp-gate').hidden, false);
  }
}

const dismissed = runPopup();
dismissed.timers[0].callback();
dismissed.element('mg-continue-browsing').__handlers.get('click')();
assert.equal(dismissed.sessionStorage.getItem('mg_v1_dismissed'), '1');
assert.equal(dismissed.localStorage.getItem('mg_v1_lead_submitted'), null, 'continue browsing must not pretend a lead was submitted');

const leadDetails = {
  requirement: 'Showroom Space',
  budget: 'Rs 2 Cr - Rs 3 Cr',
  first_name: 'Test',
  last_name: 'Lead',
  email: 'test@example.com',
  country_code: '+91',
  phone: '9876543210',
  website: '',
};
function submitPopupDetails(page, fields = leadDetails) {
  page.timers[0].callback();
  page.element('mg-details-form').__values = fields;
  page.element('mg-details-form').__handlers.get('submit')({ preventDefault() {} });
}

let confirmVerification;
const verifyResponse = new Promise(resolve => { confirmVerification = resolve; });
const submitted = runPopup({ verifyResponse });
submitted.element('#email').value = 'already-entered@example.com';
submitPopupDetails(submitted);
await nextTurn();
assert.equal(submitted.requests[0]?.url, '/api/request-otp');
assert.equal(submitted.localStorage.getItem('mg_v1_lead_submitted'), null, 'sending an OTP must not mark an unverified lead as complete');
assert.equal(submitted.element('mg-details-step').hidden, true);
assert.equal(submitted.element('mg-otp-step').hidden, false);

submitted.element('mg-otp-form').__values = { otp: '123456' };
submitted.element('mg-otp-form').__handlers.get('submit')({ preventDefault() {} });
assert.equal(submitted.element('mg-verify-otp').getAttribute('aria-busy'), 'true');
confirmVerification({ ok: true, json: async () => ({ ok: true }) });
await nextTurn();
assert.equal(submitted.localStorage.getItem('mg_v1_lead_submitted'), '1', 'a verified popup enquiry must suppress future forms');
assert.equal(submitted.element('contactForm').hidden, true, 'verified visitors must not be asked for the same details again');
assert.equal(submitted.element('contactComplete').hidden, false, 'verified visitors see a clear enquiry confirmation');
assert.equal(submitted.element('mg-success-step').hidden, false, 'verified enquiries show confirmation');
assert.equal(submitted.element('mg-otp-step').hidden, true);
assert.equal(submitted.element('#fname').value, 'Test Lead');
assert.equal(submitted.element('#phone').value, '+91 9876543210');
assert.equal(submitted.element('#email').value, 'already-entered@example.com', 'pre-existing details must be preserved');
assert.equal(submitted.element('#interest').value, 'showroom');
assert.equal(submitted.element('#message').value, 'Requirement: Showroom Space\nBudget: Rs 2 Cr - Rs 3 Cr');
assert.deepEqual(submitted.requests.map(request => request.url), ['/api/request-otp', '/api/verify-otp'], 'prefill must not send another enquiry');
submitted.element('mg-finish').__handlers.get('click')();
assert.equal(submitted.element('mg-site-content').inert, false);

const unverified = runPopup();
submitPopupDetails(unverified);
await nextTurn();
unverified.element('mg-continue-browsing').__handlers.get('click')();
assert.equal(unverified.element('#phone').value, '+91 9876543210', 'closing the OTP step keeps accepted details available in the enquiry form');
assert.equal(unverified.requests.length, 1);

console.log('[test-popup-timing] timing, suppression, OTP steps and enquiry prefill passed');
