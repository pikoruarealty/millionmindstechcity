#!/usr/bin/env bash
# Prints the result of a weekly run in one word and a few lines, for the owner's
# Wednesday message (the `tell` job in .github/workflows/seo-agent.yml).
# Tests: node scripts/test-seo-due.mjs
set -euo pipefail
case "${SITE:-}" in
  ok)      site="the live website was used like a visitor and works" ;;
  partly)  site="the inspection of the live website did not finish; no fault was found" ;;
  problem) site="the website works, but the inspection found something a person should look at" ;;
  broken)  site="the live website has a fault that stops visitors" ;;
  *)       site="the live website was not inspected" ;;
esac
if   [ "${DUE:-success}" = failure ]; then result="FAILED: the check that decides whether a run is due did not work, so nothing was started; the next start time tries again by itself"
elif [ "$UNDO" = success ];  then result="UNDONE: a check of the live website failed, so the change was taken back; the old pages are live and work"
elif [ "$UNDO" = failure ];  then result="URGENT: a check of the live website failed, and taking the change back failed or did not cure it; a person must look now"
elif [ "${SITE:-}" = broken ]; then result="URGENT: nothing new went live, but $site; a person must look now"
elif [ "$LIVE" = success ];  then result="LIVE: the changes were checked by a second Claude and published; $site"
elif [ -n "$PR" ] && [ "$PUBLISH" = failure ]; then result="WAITING: approved, but publishing failed; a person can merge the pull request; $site"
elif [ -n "$PR" ];           then result="WAITING: the pull request needs a person's yes; $site"
elif [ "$AGENT" = success ] && [ "$PROPOSED" != true ]; then result="NO CHANGE: the run finished and nothing needed a change; $site"
elif [ "$AGENT" = success ] && [ "$REVIEW" = success ] && [ "$REVIEWED" != true ]; then result="NO CHANGE: the second Claude did not let the proposed change through; $site"
else result="FAILED: the run stopped before the end; $site"
fi
echo "$result"
echo
echo "Finished: $(TZ=Asia/Kolkata date '+%A %d %B %Y, %H:%M IST')"
echo "Started by: $EVENT"
[ -z "$PR" ] || echo "Pull request: $REPO_URL/pull/$PR"
echo "Run: $REPO_URL/actions/runs/$RUN_ID"
echo "Steps: improve=$AGENT, second Claude=$REVIEW, checks=$VERIFY, pull request=$PROPOSE, publish=$PUBLISH, live check=$LIVE, visitor test=${SITE:-not run}, undo=$UNDO"
