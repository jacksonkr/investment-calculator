#!/bin/bash
# Entry point for the launchd jobs on the owner's Mac.
#
#   scripts/agents/scheduled.sh operator   weekly operator run (budget-capped,
#                                          skipped when the subscription's
#                                          weekly usage is at 90% or more)
#   scripts/agents/scheduled.sh smoke      model-free data source check
#
# launchd starts jobs with a bare PATH and no shell profile, so this script
# sets PATH itself and reads secrets from ~/.config/invest-calc/agents.env
# (AGENT_ALERT_EMAIL, RESEND_API_KEY, optionally NODE_BIN), keeping them out
# of the plist and the repo. Output is appended to company/.last-run.log, and
# a macOS notification says how the run ended.

set -u

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
LOG="$ROOT/company/.last-run.log"
ENV_FILE="$HOME/.config/invest-calc/agents.env"

# node, npm and claude live in nvm's folder; set NODE_BIN in agents.env after
# switching Node versions.
NODE_BIN="$HOME/.nvm/versions/node/v20.19.4/bin"
if [ -f "$ENV_FILE" ]; then
  set -a
  . "$ENV_FILE"
  set +a
fi
export PATH="$NODE_BIN:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"

case "${1:-}" in
  operator) cmd=(node scripts/agents/run.mjs operator --max-usage "${MAX_USAGE_PCT:-90}") ;;
  smoke) cmd=(node scripts/agents/smoke.mjs) ;;
  *)
    echo "usage: $0 operator|smoke" >&2
    exit 64
    ;;
esac

cd "$ROOT" || exit 1
{
  echo "=== $(date '+%Y-%m-%d %H:%M:%S') $1"
  "${cmd[@]}"
  status=$?
  echo "=== exit $status"
} >>"$LOG" 2>&1

case "${status:-1}" in
  0) message="Finished. Report in company/reports/." ;;
  2) message="Paused: the weekly cap is reached. See company/approvals/." ;;
  3) message="Skipped: Claude usage is high this week, or couldn't be read." ;;
  *) message="Failed (exit ${status:-1}). See company/.last-run.log." ;;
esac
/usr/bin/osascript -e "display notification \"$message\" with title \"Invest Calc agents: $1\"" >/dev/null 2>&1 || true
exit "${status:-1}"
