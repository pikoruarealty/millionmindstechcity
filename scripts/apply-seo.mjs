// Applies each page's title and description from seo/metadata.json, and the brand
// icons, to every page at build time. It contacts nothing outside this repository.
// No dependencies beyond Node built-ins.

import { readFile, writeFile, readdir } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();

async function readJsonSafe(relPath, fallback) {
  try {
    const raw = await readFile(path.join(ROOT, relPath), "utf8");
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/** Discover every .html file under the repo root, skipping node_modules/.git. */
async function discoverHtmlFiles(dir = ROOT, out = []) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name.startsWith(".")) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await discoverHtmlFiles(full, out);
    } else if (entry.name.endsWith(".html")) {
      out.push(full);
    }
  }
  return out;
}

/** file path -> route, e.g. index.html -> "/", about.html -> "/about", blog/index.html -> "/blog". */
function routeForFile(filePath) {
  const rel = path.relative(ROOT, filePath).replace(/\\/g, "/");
  if (rel === "index.html") return "/";
  if (rel.endsWith("/index.html")) return "/" + rel.slice(0, -"/index.html".length);
  return "/" + rel.replace(/\.html$/, "");
}

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function applyTitle(html, title) {
  if (!title) return html;
  return html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
}

function applyMetaDescription(html, description) {
  if (!description) return html;
  return html.replace(
    /(<meta\s+name=["']description["']\s+content=)["'][\s\S]*?["']/i,
    `$1"${escapeHtml(description)}"`,
  );
}

const BRAND_ICON_MARKER = "<!-- BRAND ICONS -->";
const BRAND_ICON_TAGS = `${BRAND_ICON_MARKER}
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/images/brand/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="192x192" href="/images/brand/favicon-192x192.png">
<link rel="apple-touch-icon" sizes="180x180" href="/images/brand/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">`;

/** Keep the brand favicon on hand-authored and generated pages alike. */
function applyBrandIcons(html) {
  if (html.includes(BRAND_ICON_MARKER)) {
    return html.replace(
      /<!-- BRAND ICONS -->[\s\S]*?<link rel="manifest" href="\/site\.webmanifest">/,
      BRAND_ICON_TAGS,
    );
  }
  if (!/<\/head>/i.test(html)) return html;
  return html.replace(/<\/head>/i, `${BRAND_ICON_TAGS}\n</head>`);
}

async function applyToFile(filePath, route, metadataForRoute) {
  let html;
  try {
    html = await readFile(filePath, "utf8");
  } catch {
    return;
  }
  let updated = html;
  if (metadataForRoute?.title) updated = applyTitle(updated, metadataForRoute.title);
  if (metadataForRoute?.meta_description) updated = applyMetaDescription(updated, metadataForRoute.meta_description);
  updated = applyBrandIcons(updated);
  if (updated !== html) {
    await writeFile(filePath, updated, "utf8");
    console.log(`[apply-seo] updated ${path.relative(ROOT, filePath)} (route ${route})`);
  }
}

async function main() {
  const metadata = await readJsonSafe("seo/metadata.json", {});

  const htmlFiles = await discoverHtmlFiles();
  for (const filePath of htmlFiles) {
    const route = routeForFile(filePath);
    await applyToFile(filePath, route, metadata[route]);
  }
}

main().catch((err) => {
  // Never fail the deploy over an SEO-application error — the generated site
  // is still valid and should ship. Log loudly instead.
  console.error("[apply-seo] unexpected error, continuing build unmodified:", err);
});
