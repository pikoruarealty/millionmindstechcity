// One command for every check before a change is proposed.
//   node scripts/seo-verify.mjs
//
//   1. the exact build Vercel runs (buildCommand in vercel.json), in a temporary
//      copy without the files Vercel leaves out and without any secret;
//   2. the rebuilt pages must be the same as the files here, so nobody edited a
//      generated page by hand or forgot to rebuild;
//   3. a crawl of every page: links, titles, schema, sitemap. Faults that are
//      already in the last commit are listed as old and do not stop the change;
//   4. the private-numbers check and the tests of all the agent's own tools.

import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statfsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { BUILD_REPORT } from './seo-agent-config.mjs';
import { crawl } from './seo-crawl.mjs';

const ROOT = process.cwd();
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64e6 });
// Nothing else reaches the build: no key can be used or shown by accident.
const ENV = { PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: 'production' };

const work = mkdtempSync(join(tmpdir(), 'seo-verify-'));
process.on('exit', () => rmSync(work, { recursive: true, force: true }));
process.on('SIGINT', () => process.exit(1));
const failures = [];

function run(label, command, args, cwd = ROOT, extra = {}) {
  const started = Date.now();
  return new Promise((done) => {
    const child = spawn(command, args, { cwd, env: { ...ENV, ...extra } });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('error', (error) => finish(1, error.message));
    child.on('close', (code) => finish(code, output));
    let finished = false;
    function finish(code, text) {
      if (finished) return;
      finished = true;
      console.log(`[seo-verify] ${code === 0 ? 'pass' : 'FAIL'}  ${label} (${((Date.now() - started) / 1000).toFixed(1)}s)`);
      if (code !== 0) failures.push(`${label}\n${text.trim().split('\n').slice(-40).join('\n')}`);
      done(code === 0);
    }
  });
}

/** The simple patterns used in .vercelignore: a file, a folder, or * within one name. */
const ignored = (existsSync('.vercelignore') ? readFileSync('.vercelignore', 'utf8') : '')
  .split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))
  .map((line) => new RegExp(`^${line.replace(/^\/|\/$/g, '').replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}(?:/|$)`));

function copyFiles() {
  const { bavail, bsize } = statfsSync(tmpdir());
  if (bavail * bsize < 5e8) throw new Error('less than 500 MB of disk space is free');
  const site = join(work, 'site');
  for (const file of new Set(git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0'))) {
    if (!file || !existsSync(join(ROOT, file)) || ignored.some((p) => p.test(file))) continue;
    mkdirSync(dirname(join(site, file)), { recursive: true });
    cpSync(join(ROOT, file), join(site, file));
  }
  return site;
}

function lastCommit() {
  const folder = join(work, 'before');
  mkdirSync(folder);
  execFileSync('git', ['archive', '--format=tar', '-o', join(work, 'before.tar'), 'HEAD']);
  execFileSync('tar', ['-xf', join(work, 'before.tar'), '-C', folder]);
  return folder;
}

function* walk(folder, top = folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const full = join(folder, entry.name);
    if (entry.isDirectory()) yield* walk(full, top);
    else yield relative(top, full);
  }
}

const site = copyFiles();
const { buildCommand } = JSON.parse(readFileSync('vercel.json', 'utf8'));
const node = process.execPath;
const [built] = await Promise.all([
  run('the build Vercel runs', '/bin/sh', ['-c', buildCommand], site),
  run('private-numbers check', node, ['scripts/check-private-numbers.mjs']),
  run('private-numbers tests', node, ['scripts/test-private-numbers.mjs']),
  run('safety-guard tests', node, ['scripts/test-seo-guard.mjs']),
  run('search-data tests', node, ['scripts/test-seo-data.mjs']),
  run('analytics tests', node, ['scripts/test-seo-analytics.mjs']),
  run('start-script tests', node, ['scripts/test-start-script.mjs']),
  run('start-day tests', node, ['scripts/test-seo-due.mjs']),
]);

if (built) {
  const stale = [...walk(site)].filter((file) => file !== BUILD_REPORT && (!existsSync(join(ROOT, file)) || !readFileSync(join(site, file)).equals(readFileSync(join(ROOT, file)))));
  console.log(`[seo-verify] ${stale.length ? 'FAIL' : 'pass'}  rebuilt pages match the files here`);
  if (stale.length) failures.push(`These files differ after a rebuild. Edit the source in seo/, then run node scripts/seo-build.mjs:\n${stale.slice(0, 30).join('\n')}`);

  const before = crawl(lastCommit());
  // From here on the copy is what visitors get: the build's own data files are gone.
  await run('hiding internal files', node, ['scripts/hide-internal-files.mjs'], site, { VERCEL: '1' });
  const visible = [...walk(site)].filter((file) => /^(?:seo|supabase|docs|deploy)\/|\.md$|^scripts\/.*\.mjs$|\.sql$|\.toml$/.test(file));
  if (visible.length) failures.push(`Internal files would be public:\n${visible.join('\n')}`);
  const after = crawl(site);
  const old = new Set(before.problems);
  const fresh = after.problems.filter((p) => !old.has(p));
  const moved = new Set(JSON.parse(readFileSync('vercel.json', 'utf8')).redirects.filter((r) => r.permanent && !r.has).map((r) => r.source));
  for (const path of before.sitemap) if (!after.sitemap.includes(path) && !moved.has(path)) fresh.push(`${path} left the sitemap without a permanent redirect`);
  console.log(`[seo-verify] ${fresh.length ? 'FAIL' : 'pass'}  crawl: ${after.pages} pages, ${after.links} links`);
  if (fresh.length) failures.push(`New faults found by the crawl:\n${fresh.join('\n')}`);
  const known = after.problems.length - after.problems.filter((p) => !old.has(p)).length;
  if (known) console.log(`[seo-verify] note: ${known} older fault(s), already in the last commit. See them with: node scripts/seo-crawl.mjs`);
}

if (failures.length) {
  console.error(`\n[seo-verify] FAIL\n\n${failures.join('\n\n')}`);
  process.exit(1);
}
console.log('[seo-verify] PASS');
