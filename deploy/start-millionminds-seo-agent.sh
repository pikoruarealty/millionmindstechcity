#!/usr/bin/env bash
# Starts the Million Minds weekly SEO agent on GitHub from an always-on server,
# because GitHub's own timer can be late or skip a start. The agent runs on GitHub,
# not here. This file is all the server needs; the website is not hosted on it.
#
#   sudo bash /opt/millionminds-seo-agent/start-millionminds-seo-agent.sh --install    # once, or to replace the key
#   sudo bash /opt/millionminds-seo-agent/start-millionminds-seo-agent.sh --uninstall
#
# Every name below is its own (key, state, cron file, log), so it cannot touch
# another agent on the same server.
#
# --install asks for a GitHub key (fine-grained, only this repository, only
# "Actions: read and write"), tests it, stores it for root only and adds
# /etc/cron.d/millionminds-seo-agent. Cron calls this script twice an hour; it does
# nothing except on Wednesdays from 06:00 to 20:59 IST, and stops for the week
# once GitHub has accepted a start. The workflow itself refuses a second run.
set -euo pipefail

REPO=pikoruarealty/millionmindstechcity
KEY_FILE=${MM_SEO_AGENT_KEY_FILE:-/root/.config/millionminds/github-seo-agent-key}
STATE_FILE=${MM_SEO_AGENT_STATE_FILE:-/var/lib/millionminds-seo-agent/last-start}
CRON_FILE=${MM_SEO_AGENT_CRON_FILE:-/etc/cron.d/millionminds-seo-agent}
LOG_FILE=/var/log/millionminds-seo-agent.log
API=${MM_SEO_AGENT_API:-https://api.github.com}
export TZ=Asia/Kolkata

# Linux first, then macOS (for the tests).
at() { date -d "@$1" "$2" 2>/dev/null || date -r "$1" "$2"; }
say() { echo "$(date '+%F %T') $*"; }

# Prints the HTTP status. The key goes in on stdin, so it never shows in `ps`.
start() {
  local key=$1 inputs=$2
  printf 'header = "Authorization: Bearer %s"\n' "$key" | curl -sS -K - -o /dev/null -w '%{http_code}' --max-time 30 \
    -X POST -H 'Accept: application/vnd.github+json' -H 'X-GitHub-Api-Version: 2022-11-28' \
    -d "{\"ref\":\"main\",\"inputs\":$inputs}" \
    "$API/repos/$REPO/actions/workflows/seo-agent.yml/dispatches" || true
}

case "${1:-}" in
  --install)
    [ "$(id -u)" = 0 ] || { echo "Run this as root (sudo)." >&2; exit 1; }
    read -rsp "Paste the GitHub key and press Enter (nothing is shown): " key; echo
    key=$(printf '%s' "$key" | tr -d '[:space:]')
    [[ "$key" =~ ^github_pat_[A-Za-z0-9_]{40,}$ ]] || { echo "NOT SAVED: that is not a fine-grained GitHub key (github_pat_...)." >&2; exit 1; }
    code=$(start "$key" '{"data_only":"true"}')
    case "$code" in
      2*) ;;
      401) echo "NOT SAVED: GitHub does not know this key (401). Copy it again." >&2; exit 1 ;;
      403|404) echo "NOT SAVED: the key lacks access ($code). It needs this repository and Actions: Read and write." >&2; exit 1 ;;
      *) echo "NOT SAVED: GitHub answered $code. Try again." >&2; exit 1 ;;
    esac
    install -d -m 700 "$(dirname "$KEY_FILE")"
    install -d -m 755 "$(dirname "$STATE_FILE")"
    (umask 077 && printf '%s\n' "$key" > "$KEY_FILE")
    # Minutes 0 and 30 hit 06:00 IST whether the server clock is UTC or IST.
    printf '# Million Minds weekly SEO agent, see %s\n0,30 * * * * root bash %s >> %s 2>&1\n' \
      "$(realpath "$0")" "$(realpath "$0")" "$LOG_FILE" > "$CRON_FILE"
    chmod 644 "$CRON_FILE"
    echo "GOOD: the key works, a harmless test run was started, and Wednesdays 06:00 IST is set."
    exit 0
    ;;
  --uninstall)
    rm -f "$CRON_FILE" "$KEY_FILE" "$STATE_FILE"
    echo "Removed. Delete the key on GitHub too."
    exit 0
    ;;
  "") ;;
  *) echo "usage: $0 [--install | --uninstall]" >&2; exit 2 ;;
esac

now=${MM_SEO_AGENT_NOW:-$(date +%s)}
today=$(at "$now" +%F)
clock=$(at "$now" +%H%M)
[ "$(at "$now" +%u)" = 3 ] && [ "$clock" -ge 0600 ] && [ "$clock" -le 2059 ] || exit 0
[ "$(cat "$STATE_FILE" 2>/dev/null || true)" != "$today" ] || exit 0

[ -r "$KEY_FILE" ] || { say "No key in $KEY_FILE; run with --install"; exit 1; }
code=$(start "$(cat "$KEY_FILE")" '{"only_if_due":"true"}')
if [[ "$code" == 2* ]]; then
  mkdir -p "$(dirname "$STATE_FILE")"
  echo "$today" > "$STATE_FILE"
  say "Started the Million Minds weekly SEO agent"
else
  say "GitHub answered $code; trying again in 30 minutes"
  exit 1
fi
