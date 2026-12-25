// Tests deploy/start-millionminds-seo-agent.sh with a pretend clock and a
// pretend GitHub on this computer. Nothing is started for real.
//   node scripts/test-start-script.mjs
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPT = 'deploy/start-millionminds-seo-agent.sh';
const KEY = `github_pat_${'x'.repeat(50)}`;
const failures = [];
let count = 0;
const expect = (ok, label) => {
  count += 1;
  if (!ok) failures.push(label);
};

let answer = 204;
let requests = [];
const server = createServer((req, res) => {
  let body = '';
  req.on('data', (chunk) => (body += chunk));
  req.on('end', () => {
    requests.push({ method: req.method, url: req.url, key: req.headers.authorization, body });
    res.writeHead(answer).end();
  });
});
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));

function run(time, { folder, key = true, args = [], input } = {}) {
  const own = folder ?? mkdtempSync(join(tmpdir(), 'mm-start-'));
  const file = (name) => join(own, name);
  if (key) writeFileSync(file('key'), `${KEY}\n`);
  requests = [];
  return new Promise((done) => {
    const child = spawn('bash', [SCRIPT, ...args], {
      env: {
        PATH: process.env.PATH,
        MM_SEO_AGENT_KEY_FILE: file('key'),
        MM_SEO_AGENT_STATE_FILE: file('state/last'),
        MM_SEO_AGENT_CRON_FILE: file('cron'),
        MM_SEO_AGENT_API: `http://127.0.0.1:${server.address().port}`,
        MM_SEO_AGENT_NOW: String(Date.parse(`${time}+05:30`) / 1000),
      },
    });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.stdin.end(input ?? '');
    child.on('close', (code) => {
      const state = existsSync(file('state/last')) ? readFileSync(file('state/last'), 'utf8').trim() : null;
      if (!folder) rmSync(own, { recursive: true, force: true });
      done({ code, output, sent: [...requests], state });
    });
  });
}

// 23 Dec 2026 is a Wednesday.
for (const [time, starts, label] of [
  ['2026-12-22T09:00:00', false, 'Tuesday'],
  ['2026-12-23T05:59:59', false, 'Wednesday before 06:00'],
  ['2026-12-23T06:00:00', true, 'Wednesday 06:00'],
  ['2026-12-23T08:30:00', true, 'Wednesday, server was off until 08:30'],
  ['2026-12-23T20:59:00', true, 'Wednesday 20:59'],
  ['2026-12-23T21:00:00', false, 'Wednesday after 21:00'],
  ['2026-12-24T06:00:00', false, "Thursday, another agent's day"],
]) {
  const result = await run(time);
  expect(result.sent.length === (starts ? 1 : 0), `${label}: should ${starts ? '' : 'not '}start`);
  expect(result.code === 0, `${label}: should end without an error, got ${result.code} ${result.output}`);
}

const folder = mkdtempSync(join(tmpdir(), 'mm-start-'));
answer = 500;
const failed = await run('2026-12-23T06:00:00', { folder });
expect(failed.code === 1 && failed.state === null, 'GitHub is down: remembered as not started');
answer = 204;
const retry = await run('2026-12-23T06:30:00', { folder });
expect(retry.sent.length === 1 && retry.state === '2026-12-23', 'tries again 30 minutes later and remembers it');
expect((await run('2026-12-23T07:00:00', { folder })).sent.length === 0, 'does not start twice in a week');
expect((await run('2026-12-30T06:00:00', { folder })).sent.length === 1, 'starts again the next Wednesday');
rmSync(folder, { recursive: true, force: true });

const [sent] = retry.sent;
expect(sent.method === 'POST' && sent.url === '/repos/pikoruarealty/millionmindstechcity/actions/workflows/seo-agent.yml/dispatches', 'starts the right workflow in the right repository');
expect(sent.key === `Bearer ${KEY}`, 'sends the key');
expect(JSON.parse(sent.body).inputs.only_if_due === 'true' && JSON.parse(sent.body).ref === 'main', 'asks GitHub to skip if a run already happened');
expect(!retry.output.includes(KEY) && !failed.output.includes(KEY), 'never prints the key');

const noKey = await run('2026-12-23T06:00:00', { key: false });
expect(noKey.code === 1 && noKey.sent.length === 0 && /--install/.test(noKey.output), 'no key: says what to do');
if (process.getuid?.() !== 0) expect((await run('2026-12-23T06:00:00', { args: ['--install'], input: `${KEY}\n` })).code === 1, 'install needs an administrator');
expect((await run('2026-12-23T06:00:00', { args: ['--wrong'] })).code === 2, 'unknown option is refused');

const text = readFileSync(SCRIPT, 'utf8');
const names = [...text.matchAll(/\/(?:root|var|etc)\/[\w./-]+/g)].map((m) => m[0]).filter((name) => /agent|\.config/.test(name));
expect(names.length >= 5 && names.every((name) => name.includes('millionminds')), 'every file it uses has its own name');

server.close();
if (failures.length) {
  console.error(`[test-start-script] FAIL\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`[test-start-script] PASS: ${count} cases`);
