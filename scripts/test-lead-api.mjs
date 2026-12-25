import assert from 'node:assert/strict';

process.env.OTP_SECRET = 'test-only-secret-that-is-longer-than-thirty-two-characters';
process.env.TWO_FACTOR_API_KEY = 'test-2factor-key';
process.env.SUPABASE_URL = 'https://test-project.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_test_only';
process.env.BREVO_API_KEY = 'test-brevo-key';
process.env.BREVO_SENDER_EMAIL = 'verified@example.com';
process.env.BREVO_SENDER_NAME = 'Million Minds Test';
process.env.ADMIN_EMAIL = 'admin@example.com';
// Pin every accepted alias so real deployment variables (e.g. in Vercel) never leak into the test.
process.env.LEAD_NOTIFY_EMAIL = 'admin@example.com';
delete process.env.BREVO_API;
delete process.env.TWOFACTOR_API_KEY;
delete process.env.GA4_API_SECRET;
const brevoRecipients = [];

const { default: requestOtp } = await import('../api/request-otp.mjs');
const { default: verifyOtp } = await import('../api/verify-otp.mjs');
const { default: submitLead } = await import('../api/submit-lead.mjs');
const { sendOtpSms } = await import('../api/_lib.mjs');

let otpRecord = null;
let deliveredOtp = '';
const savedLeads = [];
let sentEmails = 0;
let failSupabase = false;
const counts = [];
let googleDown = false;
let smsResponseBody = { Status: 'Success' };

globalThis.fetch = async (input, options = {}) => {
  const url = String(input);
  const method = options.method || 'GET';
  if (failSupabase && url.startsWith('https://test-project.supabase.co/')) throw new Error('Mocked Supabase outage');
  if (url.startsWith('https://test-project.supabase.co/rest/v1/otp_challenges')) {
    if (method === 'POST') {
      otpRecord = { ...JSON.parse(options.body), attempts: 0, used_at: null };
      return Response.json([otpRecord], { status: 201 });
    }
    if (method === 'GET') return Response.json(otpRecord ? [otpRecord] : []);
    if (method === 'PATCH') {
      otpRecord = { ...otpRecord, ...JSON.parse(options.body) };
      return Response.json([otpRecord]);
    }
    if (method === 'DELETE') {
      otpRecord = null;
      return Response.json([]);
    }
  }
  if (url === 'https://test-project.supabase.co/rest/v1/leads' && method === 'POST') {
    const lead = { id: `lead-${savedLeads.length + 1}`, ...JSON.parse(options.body) };
    savedLeads.push(lead);
    return Response.json([lead], { status: 201 });
  }
  if (url.startsWith('https://2factor.in/API/V1/')) {
    const parts = url.split('/');
    deliveredOtp = decodeURIComponent(parts[parts.indexOf('SMS') + 2] || '');
    return Response.json(smsResponseBody);
  }
  if (url === 'https://api.brevo.com/v3/smtp/email') {
    sentEmails += 1;
    brevoRecipients.push(JSON.parse(options.body).to[0].email);
    return Response.json({ messageId: `email-${sentEmails}` }, { status: 201 });
  }
  if (url.startsWith('https://www.google-analytics.com/mp/collect?')) {
    counts.push({ url, body: JSON.parse(options.body) });
    if (googleDown) throw new Error('Mocked Google outage');
    return new Response(null, { status: 204 });
  }
  throw new Error(`Unexpected mocked request: ${method} ${url}`);
};

function apiRequest(path, payload, origin = 'https://www.millionmindstechcity.in') {
  return new Request(`https://www.millionmindstechcity.in/api/${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin,
      'x-forwarded-for': '203.0.113.20',
      'user-agent': 'lead-api-test',
    },
    body: JSON.stringify(payload),
  });
}

const gateLead = {
  requirement: 'Office space',
  budget: 'Rs 4 Cr - Rs 5 Cr',
  first_name: 'Test',
  last_name: 'Lead',
  email: 'test@example.com',
  country_code: '+91',
  phone: '9876543210',
  website: '',
};

const otpStartResponse = await requestOtp.fetch(apiRequest('request-otp', gateLead));
const otpStartBody = await otpStartResponse.json();
assert.equal(otpStartResponse.status, 200);
assert.equal(otpStartBody.ok, true);
assert.match(otpStartBody.challenge, /^[0-9a-f-]{36}\.\d{13}\.[A-Za-z0-9_-]+$/i);
assert.match(deliveredOtp, /^\d{6}$/);
assert.ok(otpRecord?.otp_digest);
assert.equal(otpRecord?.lead_data?.email, gateLead.email);

const verifyResponse = await verifyOtp.fetch(apiRequest('verify-otp', {
  challenge: otpStartBody.challenge,
  otp: deliveredOtp,
}));
assert.equal(verifyResponse.status, 200);
assert.deepEqual(await verifyResponse.json(), { ok: true, counted: false });
assert.equal(savedLeads.length, 1);
assert.ok(savedLeads[0].verified_at);
assert.ok(otpRecord.used_at);

smsResponseBody = { Status: 'Failure', Details: 'SMS not accepted' };
await assert.rejects(sendOtpSms(gateLead, '123456', { twoFactorApiKey: 'test-2factor-key' }), /2Factor OTP request failed/);
smsResponseBody = {};
await assert.rejects(sendOtpSms(gateLead, '123456', { twoFactorApiKey: 'test-2factor-key' }), /2Factor OTP request failed/);
smsResponseBody = { Status: 'Success' };

const contactResponse = await submitLead.fetch(apiRequest('submit-lead', {
  fname: 'Contact Test',
  email: 'contact@example.com',
  phone: '+91 98765 43210',
  interest: 'Corporate office',
  message: 'Please arrange a consultation.',
  website: '',
}));
assert.equal(contactResponse.status, 200);
assert.deepEqual(await contactResponse.json(), { ok: true, counted: false });
assert.equal(savedLeads.length, 2);
assert.equal(savedLeads[1].source, 'Website contact form');
assert.equal(savedLeads[1].verified_at, null);
// Each lead sends the admin notification and a client thank-you.
assert.equal(sentEmails, 4);
assert.equal(brevoRecipients.filter((to) => to === 'admin@example.com').length, 2);
assert.equal(brevoRecipients.filter((to) => to !== 'admin@example.com').length, 2);

failSupabase = true;
const originalConsoleError = console.error;
console.error = () => {};
const otpBeforeOutage = deliveredOtp;
const otpOutageResponse = await requestOtp.fetch(apiRequest('request-otp', { ...gateLead, phone: '9876543211' }));
assert.equal(otpOutageResponse.status, 500);
assert.equal(deliveredOtp, otpBeforeOutage, 'SMS must not be sent when its challenge cannot be saved');
const emailFallbackResponse = await submitLead.fetch(apiRequest('submit-lead', {
  fname: 'Fallback Test',
  email: 'fallback@example.com',
  phone: '+91 98765 43211',
  interest: 'Office space',
  message: 'Capture through email when the database is unavailable.',
  website: '',
}));
assert.equal(emailFallbackResponse.status, 200);
assert.deepEqual(await emailFallbackResponse.json(), { ok: true, counted: false });
assert.equal(savedLeads.length, 2);
assert.equal(sentEmails, 6);
console.error = originalConsoleError;
failSupabase = false;

const blockedOriginResponse = await submitLead.fetch(apiRequest('submit-lead', {
  fname: 'Blocked', email: 'blocked@example.com', phone: '9876543210', message: 'Blocked request',
}, 'https://malicious.example'));
assert.equal(blockedOriginResponse.status, 403);

// Counting accepted enquiries from the server: never personal details, never a reason to fail.
assert.equal(counts.length, 0, 'without the key the browser counts');
process.env.GA4_API_SECRET = 'test-count-key';
const contact = { fname: 'Private Name', email: 'private@example.com', phone: '9123456780', message: 'Private message' };
const contactRequest = (cookie, origin) => {
  const request = apiRequest('submit-lead', contact, origin);
  if (cookie) request.headers.set('cookie', cookie);
  request.headers.set('x-forwarded-for', `203.0.113.${100 + counts.length}`);
  return request;
};
assert.deepEqual(await (await submitLead.fetch(contactRequest('a=b; _ga=GA1.1.111.222; _ga_8TKPR20FTL=GS2.1.s1766650000$o1$g1'))).json(), { ok: true, counted: true });
assert.equal(counts[0].body.client_id, '111.222');
assert.deepEqual(counts[0].body.events, [{ name: 'generate_lead', params: { lead_source: 'contact_form', engagement_time_msec: 1, session_id: '1766650000' } }]);
assert.doesNotMatch(JSON.stringify(counts), /private|9123456780/i, 'no personal details go to Google');
await submitLead.fetch(contactRequest());
assert.match(counts[1].body.client_id, /^\d+\.\d+$/, 'a browser that blocks Google is still counted');
assert.ok(!('session_id' in counts[1].body.events[0].params), 'Google asks not to make up a session');
const secondOtp = await (await requestOtp.fetch(apiRequest('request-otp', { ...gateLead, phone: '9876543212' }))).json();
assert.deepEqual(await (await verifyOtp.fetch(apiRequest('verify-otp', { challenge: secondOtp.challenge, otp: deliveredOtp }))).json(), { ok: true, counted: true });
assert.equal(counts[2].body.events[0].params.lead_source, 'popup');
googleDown = true;
console.error = () => {};
const savedBefore = savedLeads.length;
assert.deepEqual(await (await submitLead.fetch(contactRequest())).json(), { ok: true, counted: false }, 'a Google outage must not affect the enquiry');
assert.equal(savedLeads.length, savedBefore + 1);
console.error = originalConsoleError;
googleDown = false;
const sent = counts.length;
const badCode = await verifyOtp.fetch(apiRequest('verify-otp', { challenge: secondOtp.challenge, otp: '000000' }));
assert.notEqual(badCode.status, 200);
assert.equal(counts.length, sent, 'a refused enquiry is not counted');
delete process.env.GA4_API_SECRET;

const invalidMethodResponse = await submitLead.fetch(new Request('https://www.millionmindstechcity.in/api/submit-lead'));
assert.equal(invalidMethodResponse.status, 405);

console.log('[test-lead-api] OTP request and verification, provider rejection, database-outage SMS guard, lead capture fallback, origin protection and method handling passed');
