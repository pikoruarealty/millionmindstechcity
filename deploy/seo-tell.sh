#!/usr/bin/env bash
# Sends the owner the result of a weekly run. GitHub emails the person who is assigned
# and mentioned. Used by the `tell` job in .github/workflows/seo-agent.yml, after
# deploy/seo-result.sh has written the text.   bash deploy/seo-tell.sh <file with the text>
#   there is a pull request   a comment on it (live, waiting, or taken back)
#   there is none             an issue; closed at once when nothing needed a change
# Tests: node scripts/test-seo-due.mjs
set -euo pipefail
api="repos/$GH_REPO/issues"
result="$(cut -d: -f1 <<< "$(head -n 1 "$1")")"
body="@$NOTIFY $(cat "$1")"

if [ -n "${PR:-}" ]; then
  number="$PR"
  gh api -X POST "$api/$PR/comments" -f "body=$body" > /dev/null
else
  number="$(gh api -X POST "$api" -f "title=Weekly SEO run: $result" -f "body=$body" --jq .number)"
fi
# The message itself has been sent, so a failure here must not fail the run.
gh api -X POST "$api/$number/assignees" -f "assignees[]=$NOTIFY" > /dev/null || echo "::warning::Could not assign #$number"
if [ -z "${PR:-}" ] && [ "$result" = "NO CHANGE" ]; then
  gh api -X PATCH "$api/$number" -f state=closed > /dev/null
fi
echo "Told $NOTIFY in #$number: $result"
