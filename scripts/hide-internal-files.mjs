// The last step of the hosting build. The build needs these files, but visitors do
// not: without this step anyone could open them on the live website.
// It runs only on Vercel, on Vercel's own copy. Anywhere else it does nothing.
// Files the build does not need are listed in .vercelignore instead.
import { readdirSync, rmSync } from 'node:fs';

if (process.env.VERCEL) {
  const internal = [
    'seo',
    ...readdirSync('.').filter((name) => name.endsWith('.md')),
    ...readdirSync('scripts').filter((name) => name.endsWith('.mjs')).map((name) => `scripts/${name}`),
  ];
  for (const path of internal) rmSync(path, { recursive: true, force: true });
  console.log(`[hide-internal-files] removed ${internal.length} internal files and folders from the published copy`);
} else {
  console.log('[hide-internal-files] not on Vercel: nothing removed');
}
