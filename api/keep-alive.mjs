import { getConfig } from "./_lib.mjs";

// Supabase free-tier projects pause after 7 days with no activity. Vercel Cron
// hits this daily so the database never goes idle long enough to pause.
export default {
  async fetch(request) {
    const isVercelCron = (request.headers.get("user-agent") || "").startsWith("vercel-cron/");
    if (!isVercelCron) return new Response("Not found", { status: 404 });

    try {
      const config = getConfig({ requireDatabase: true });
      const response = await fetch(`${config.supabaseUrl}/rest/v1/leads?select=id&limit=1`, {
        method: "HEAD",
        headers: {
          apikey: config.supabaseServiceRoleKey,
          ...(config.supabaseServiceRoleKey.startsWith("sb_") ? {} : { Authorization: `Bearer ${config.supabaseServiceRoleKey}` }),
          "User-Agent": "MillionMinds-VercelServer/1.0",
        },
      });
      return new Response(`Supabase ping: ${response.status}`, { status: response.ok ? 200 : 502 });
    } catch (error) {
      return new Response(`Supabase ping failed: ${error.message}`, { status: 502 });
    }
  },
};
