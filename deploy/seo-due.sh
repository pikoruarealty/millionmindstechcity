#!/usr/bin/env bash
# Decides whether an automatic start of the weekly SEO agent has work to do. Used by
# the `due` job in .github/workflows/seo-agent.yml; writes run=true or run=false.
# Tests: node scripts/test-seo-due.mjs
set -euo pipefail

if [ "$GITHUB_EVENT_NAME" != "schedule" ] && [ "${ONLY_IF_DUE:-}" != "true" ]; then
  echo "run=true" >> "$GITHUB_OUTPUT"; exit 0
fi

# The week starts on Wednesday 06:00 IST, which is 00:30 UTC. Second 0 of the Unix
# clock was a Thursday, so the first such moment was 6 days and 30 minutes later.
week=604800
first=$((6 * 86400 + 1800))
now="${SEO_NOW:-$(date +%s)}"
since=$((first + (now - first) / week * week))
wait=$((since + week - now))
if [ "$wait" -le 9900 ]; then
  echo "Too early: waiting $((wait / 60)) minutes for Wednesday 06:00 IST"
  ${SEO_SLEEP:-sleep} "$wait"
  since=$((since + week))
fi

# An early start waits before it works, so look at when the work began, not at when
# the run was created.
api="repos/$GITHUB_REPOSITORY/actions"
from="$(jq -rn "$((since - 21600)) | todate")"
ids="$(gh api "$api/workflows/seo-agent.yml/runs?per_page=100&created=%3E%3D$from" \
  --jq '.workflow_runs[] | select(.display_title != "SEO agent (data test only)") | .id')"
for id in $ids; do
  [ "$id" != "$GITHUB_RUN_ID" ] || continue
  # A skipped job has no steps.
  started="$(gh api "$api/runs/$id/jobs" \
    --jq "[.jobs[] | select(.name == \"Measure and improve\" and (.steps | length) > 0 and (.started_at | fromdate) >= $since)] | length")"
  if [ "$started" -gt 0 ]; then
    echo "Already done this week: ${GITHUB_SERVER_URL:-https://github.com}/$GITHUB_REPOSITORY/actions/runs/$id" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
    echo "run=false" >> "$GITHUB_OUTPUT"; exit 0
  fi
done
echo "Nothing has run since $(jq -rn "$since | todate"): starting" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
echo "run=true" >> "$GITHUB_OUTPUT"
