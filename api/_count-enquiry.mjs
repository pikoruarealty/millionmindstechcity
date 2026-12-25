// Tells Google Analytics from our server that an enquiry was accepted, so a browser
// that blocks Google does not leave a gap. Sends no name, phone, email or message.
// Without GA4_API_SECRET (Vercel, Production only) it does nothing, and the browser
// counts as before (scripts/analytics.js). It can never delay or fail an enquiry.
import { randomInt } from "node:crypto";

const MEASUREMENT_ID = "G-8TKPR20FTL";
const HOST = "www.millionmindstechcity.in";

/** source: "popup" or "contact_form". Returns true when Google accepted the message. */
export async function countEnquiry(request, source) {
  try {
    const secret = process.env.GA4_API_SECRET?.trim();
    if (!secret || new URL(request.headers.get("origin") || "http://none").host !== HOST) return false;
    // Google's own cookies, when there are any, connect the enquiry to the visit.
    const cookies = request.headers.get("cookie") || "";
    const visitor = cookies.match(/(?:^|;\s*)_ga=GA\d+\.\d+\.(\d+\.\d+)/)?.[1] || `${randomInt(1, 2 ** 31)}.${Math.floor(Date.now() / 1000)}`;
    const session = cookies.match(/(?:^|;\s*)_ga_8TKPR20FTL=GS\d+\.\d+\.s?(\d+)/)?.[1];
    const response = await fetch(`https://www.google-analytics.com/mp/collect?measurement_id=${MEASUREMENT_ID}&api_secret=${encodeURIComponent(secret)}`, {
      method: "POST",
      signal: AbortSignal.timeout(2000),
      body: JSON.stringify({
        client_id: visitor,
        consent: { ad_user_data: "DENIED", ad_personalization: "DENIED" },
        events: [{ name: "generate_lead", params: { lead_source: source, engagement_time_msec: 1, ...(session && { session_id: session }) } }],
      }),
    });
    return response.ok;
  } catch (error) {
    console.error("[count-enquiry] not counted:", error?.name || "error"); // never the address: it holds the secret
    return false;
  }
}
