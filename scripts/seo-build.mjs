// Rebuilds every generated page from its source, the way Vercel does.
//   node scripts/seo-build.mjs
// Run it after editing seo/*.json. It never contacts the outside REIP tool.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { BUILD_REPORT } from './seo-agent-config.mjs';

const env = { ...process.env, REIP_MANIFEST_TOKEN: '' };
const report = existsSync(BUILD_REPORT) ? readFileSync(BUILD_REPORT) : null;
try {
  for (const script of ['generate-seo-pages', 'apply-seo', 'validate-seo'])
    execFileSync(process.execPath, [`scripts/${script}.mjs`], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  console.log('[seo-build] PASS: pages rebuilt and validated');
} catch (error) {
  console.error(`[seo-build] FAIL\n${String(error.stderr || error.message).trim()}`);
  process.exitCode = 1;
} finally {
  // Only its date changes from build to build.
  if (report) writeFileSync(BUILD_REPORT, report);
}
