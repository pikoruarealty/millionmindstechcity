#!/usr/bin/env bash
# Prints the result of a weekly run in one word and a few lines, for the owner's
# Wednesday message (the `tell` job in .github/workflows/seo-agent.yml).
# Tests: node scripts/test-seo-due.mjs
set -euo pipefail
if   [ "$UNDO" = success ];  then result="UNDONE: the live check failed, so the change was taken back; the old pages are live"
elif [ "$UNDO" = failure ];  then result="URGENT: the live check failed and taking the change back also failed; a person must look now"
elif [ "$LIVE" = success ];  then result="LIVE: the changes were checked by a second Claude, published, and the live pages were checked"
elif [ -n "$PR" ] && [ "$PUBLISH" = failure ]; then result="WAITING: approved, but publishing failed; a person can merge the pull request"
elif [ -n "$PR" ];           then result="WAITING: the pull request needs a person's yes"
elif [ "$AGENT" = success ] && [ "$PROPOSED" != true ]; then result="NO CHANGE: the run finished and nothing needed a change"
elif [ "$AGENT" = success ] && [ "$REVIEW" = success ] && [ "$REVIEWED" != true ]; then result="NO CHANGE: the second Claude did not let the proposed change through"
else result="FAILED: the run stopped before the end"
fi
echo "$result"
echo
echo "Finished: $(TZ=Asia/Kolkata date '+%A %d %B %Y, %H:%M IST')"
echo "Started by: $EVENT"
[ -z "$PR" ] || echo "Pull request: $REPO_URL/pull/$PR"
echo "Run: $REPO_URL/actions/runs/$RUN_ID"
echo "Steps: improve=$AGENT, second Claude=$REVIEW, checks=$VERIFY, pull request=$PROPOSE, publish=$PUBLISH, live check=$LIVE, undo=$UNDO"
