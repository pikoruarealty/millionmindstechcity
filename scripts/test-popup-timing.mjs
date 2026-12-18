import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const script = html.match(/<script id="mg-otp-gate-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(script, 'homepage lead popup script must exist');
assert.match(
  html,
  /trackSeoEvent\('enquiry_form_submit',[\s\S]*?localStorage\.setItem\('mg_v1_lead_submitted', '1'\)/,
  'successful homepage enquiries must suppress the popup on later visits',
);

function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
  };
}

function runPopup({ leadSubmitted = false, legacyUnlocked = false, sessionDismissed = false } = {}) {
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
      const node = {
        hidden: id === 'mg-otp-gate',
        inert: false,
        disabled: false,
        textContent: '',
        removed: false,
        classList: makeClassList(),
        __values: {},
        addEventListener: (type, handler) => handlers.set(type, handler),
        querySelector: () => ({ focus() {} }),
        reset() {},
        remove() { node.removed = true; },
        __handlers: handlers,
      };
      if (id === 'mg-otp-form') node.elements = { otp: { focus() {} } };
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
  }

  const context = {
    document,
    window,
    localStorage,
    sessionStorage,
    FormData: FormDataMock,
    fetch: async (url, options) => {
      requests.push({ url, options });
      return { ok: true, json: async () => ({ ok: true, challenge: 'challenge-token' }) };
    },
    setInterval: () => 1,
    clearInterval() {},
  };
  vm.runInNewContext(script, context, { filename: 'mg-otp-gate-script' });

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

const dismissed = runPopup();
dismissed.timers[0].callback();
dismissed.element('mg-continue-browsing').__handlers.get('click')();
assert.equal(dismissed.sessionStorage.getItem('mg_v1_dismissed'), '1');
assert.equal(dismissed.localStorage.getItem('mg_v1_lead_submitted'), null, 'continue browsing must not pretend a lead was submitted');

const submitted = runPopup();
submitted.timers[0].callback();
submitted.element('mg-details-form').__values = {
  requirement: 'Office space',
  budget: '10-25 Lakh',
  first_name: 'Test',
  last_name: 'Lead',
  email: 'test@example.com',
  country_code: '+91',
  phone: '9876543210',
  website: '',
};
submitted.element('mg-details-form').__handlers.get('submit')({ preventDefault() {} });
await new Promise(resolve => globalThis.setTimeout(resolve, 0));
assert.equal(submitted.requests[0]?.url, '/api/request-otp');
assert.equal(submitted.localStorage.getItem('mg_v1_lead_submitted'), '1', 'accepted popup details must suppress future popups');

console.log('[test-popup-timing] 15-second delay and submitted-lead suppression passed');
