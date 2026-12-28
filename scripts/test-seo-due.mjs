// Tests deploy/seo-due.sh with a pretend clock and a pretend GitHub: does an automatic
// start of the weekly agent go ahead, wait, or stop?   node scripts/test-seo-due.mjs
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const folder = mkdtempSync(join(tmpdir(), 'seo-due-'));
process.on('exit', () => rmSync(folder, { recursive: true, force: true }));
// Answers like `gh api <address> --jq <filter>`, from the runs below.
writeFileSync(join(folder, 'gh'), `#!/bin/bash
case "$2" in
  *workflows/seo-agent.yml/runs*) from=$(sed 's/.*%3E%3D//' <<< "$2"); jq --arg f "$from" '{workflow_runs: [.[] | select(.created_at >= $f)]}' "$RUNS" | jq -r "$4" ;;
  *) id=$(sed -E 's|.*/runs/([0-9]+)/jobs|\\1|' <<< "$2"); jq --argjson i "$id" '{jobs: [.[] | select(.id == $i) | .job]}' "$RUNS" | jq -r "$4" ;;
esac
`);
chmodSync(join(folder, 'gh'), 0o755);

const iso = (ist) => new Date(`${ist}+05:30`).toISOString().replace('.000', '');
const run = (id, created, began, title = 'SEO agent (weekly)') => ({
  id, created_at: iso(created), display_title: title,
  job: { name: 'Measure and improve', started_at: began ? iso(began) : null, steps: began ? [{}] : [] },
});

function due(now, runs = [], { event = 'schedule', onlyIfDue = '' } = {}) {
  const [output, list] = [join(folder, 'output'), join(folder, 'runs.json')];
  writeFileSync(output, '');
  writeFileSync(list, JSON.stringify(runs));
  const result = spawnSync('bash', ['deploy/seo-due.sh'], {
    encoding: 'utf8',
    env: {
      PATH: `${folder}:${process.env.PATH}`, RUNS: list, GITHUB_OUTPUT: output, GITHUB_EVENT_NAME: event, ONLY_IF_DUE: onlyIfDue,
      GITHUB_REPOSITORY: 'a/b', GITHUB_RUN_ID: '99', SEO_SLEEP: 'echo slept', SEO_NOW: String(Date.parse(`${now}+05:30`) / 1000),
    },
  });
  return `${readFileSync(output, 'utf8').trim() || `error ${result.stderr}`}${result.stdout.match(/slept (\d+)/)?.[1] ? ` after ${result.stdout.match(/slept (\d+)/)[1]}s` : ''}`;
}

// 30 Dec 2026 is a Wednesday.
const lastWeek = run(1, '2026-12-23T06:00:10', '2026-12-23T06:01:00');
const waited = run(2, '2026-12-30T03:50:00', '2026-12-30T06:01:00');
const cases = [
  ['Wednesday 06:00, nothing yet', due('2026-12-30T06:00:00', [lastWeek]), 'run=true'],
  ['an early start waits, then works', due('2026-12-30T04:00:00', [lastWeek]), 'run=true after 7200s'],
  ['Tuesday evening does not wait', due('2026-12-29T22:00:00', [lastWeek]), 'run=false'],
  ['a backup after an early start that waited', due('2026-12-30T06:11:00', [lastWeek, waited]), 'run=false'],
  ['a run that found nothing to do does not count', due('2026-12-30T06:11:00', [run(3, '2026-12-30T06:00:00', null)]), 'run=true'],
  ['a data test does not count', due('2026-12-30T06:11:00', [run(4, '2026-12-30T06:05:00', '2026-12-30T06:05:30', 'SEO agent (data test only)')]), 'run=true'],
  ['its own run does not count', due('2026-12-30T06:11:00', [run(99, '2026-12-30T06:11:00', '2026-12-30T06:11:00')]), 'run=true'],
  ['a run by hand on Tuesday does not replace Wednesday', due('2026-12-30T06:00:00', [run(5, '2026-12-29T15:00:00', '2026-12-29T15:01:00')]), 'run=true'],
  ['Thursday after a good Wednesday', due('2026-12-31T06:52:00', [waited]), 'run=false'],
  ['Thursday catches up a missed Wednesday', due('2026-12-31T06:52:00', [lastWeek]), 'run=true'],
  ['a start by hand always goes ahead', due('2026-12-31T09:00:00', [waited], { event: 'workflow_dispatch' }), 'run=true'],
  ['the Mac or a server stops when it is done', due('2026-12-30T07:00:00', [waited], { event: 'workflow_dispatch', onlyIfDue: 'true' }), 'run=false'],
];

// deploy/seo-result.sh: the first word of the result left for the Wednesday message.
const skip = 'skipped';
const result = (steps) => spawnSync('bash', ['deploy/seo-result.sh'], {
  encoding: 'utf8',
  env: { PATH: process.env.PATH, AGENT: 'success', PROPOSED: 'true', REVIEW: 'success', REVIEWED: 'true', VERIFY: 'success', PROPOSE: 'success', PR: '9', PUBLISH: 'success', LIVE: 'success', SITE: 'ok', UNDO: skip, EVENT: 'GitHub timer', RUN_ID: '1', REPO_URL: 'https://x', ...steps },
}).stdout.split(':')[0];
const none = { VERIFY: skip, PROPOSE: skip, PR: '', PUBLISH: skip, LIVE: skip };
cases.push(
  ['published', result({}), 'LIVE'],
  ['held by the second Claude', result({ PUBLISH: skip, LIVE: skip }), 'WAITING'],
  ['publishing failed', result({ PUBLISH: 'failure', LIVE: skip }), 'WAITING'],
  ['taken back', result({ LIVE: 'failure', UNDO: 'success' }), 'UNDONE'],
  ['could not be taken back', result({ LIVE: 'failure', UNDO: 'failure' }), 'URGENT'],
  ['nothing to change', result({ ...none, PROPOSED: '', REVIEW: skip, REVIEWED: '' }), 'NO CHANGE'],
  ['refused by the second Claude', result({ ...none, REVIEWED: '' }), 'NO CHANGE'],
  ['the visitor test failed and the change was taken back', result({ SITE: 'broken', UNDO: 'success' }), 'UNDONE'],
  ['the website is broken without a change', result({ ...none, PROPOSED: '', REVIEW: skip, REVIEWED: '', SITE: 'broken' }), 'URGENT'],
  ['published, a person should look at something', result({ SITE: 'problem' }), 'LIVE'],
  ['the agent failed', result({ ...none, AGENT: 'failure', PROPOSED: '', REVIEW: skip, REVIEWED: '' }), 'FAILED'],
  ['the checks failed', result({ ...none, VERIFY: 'failure' }), 'FAILED'],
  ['the start check itself failed', result({ ...none, DUE: 'failure', AGENT: skip, PROPOSED: '', REVIEW: skip, REVIEWED: '', SITE: '' }), 'FAILED'],
);

// deploy/seo-tell.sh: what GitHub is asked to do, and that the right person is named.
const calls = join(folder, 'calls');
writeFileSync(join(folder, 'gh'), `#!/bin/bash
echo "$3 \${4#repos/a/b/}" >> "$CALLS"
printf '%s\\n' "$@" | grep -E '^(title|assignees..|state)=|@' | cut -c1-60 >> "$CALLS"
case "$4" in */issues) echo 12 ;; */assignees) exit "\${ASSIGN:-0}" ;; esac
`);
function tell(text, env = {}) {
  writeFileSync(calls, '');
  writeFileSync(join(folder, 'result.txt'), text);
  const { status } = spawnSync('bash', ['deploy/seo-tell.sh', join(folder, 'result.txt')], { env: { PATH: `${folder}:${process.env.PATH}`, CALLS: calls, GH_REPO: 'a/b', NOTIFY: 'owner', ...env } });
  return `${status} ${readFileSync(calls, 'utf8').trim().split('\n').join(' | ')}`;
}
const onPr = 'POST issues/9/comments | body=@owner LIVE: published | POST issues/9/assignees | assignees[]=owner';
cases.push(
  ['live: a comment on the pull request', tell('LIVE: published\n\nmore: text', { PR: '9' }), `0 ${onPr}`],
  ['a failed assignment does not fail the run', tell('LIVE: published', { PR: '9', ASSIGN: '1' }), `0 ${onPr}`],
  ['failed: an open issue', tell('FAILED: stopped', { PR: '' }), '0 POST issues | title=Weekly SEO run: FAILED | body=@owner FAILED: stopped | POST issues/12/assignees | assignees[]=owner'],
  ['no change: an issue that is closed', tell('NO CHANGE: fine'), '0 POST issues | title=Weekly SEO run: NO CHANGE | body=@owner NO CHANGE: fine | POST issues/12/assignees | assignees[]=owner | PATCH issues/12 | state=closed'],
);
const failed = cases.filter(([, got, wanted]) => got !== wanted);
for (const [label, got, wanted] of failed) console.error(`FAIL ${label}: got "${got}", wanted "${wanted}"`);
console.log(`[test-seo-due] ${cases.length - failed.length} of ${cases.length} passed`);
process.exitCode = failed.length ? 1 : 0;
