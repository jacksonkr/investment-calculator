# Mac checklist

What the Mac must build and check after pulling work made on the PC. Newest section first. Tick a box only when the step was done, and say what was run.

## 2026-12-30: the worst-drop insight is descriptive

Web code only (`src/components/HistoryResults.tsx`, `src/lib/history.ts`); no native change. It reaches iOS with the next build.

- [ ] `npm ci && npm test && npm run build:ios`, then run on the iPhone.
- [ ] In a market index replay (S&P 500, 30 years), "What this shows" reads "The hardest stretch was Oct 2007 to Feb 2009, when the price fell 51%. It was back at its earlier high in Mar 2012, 3.1 years after the low." and no longer says "Staying invested…".

## 2026-12-15: the Blue RnD team takes over; the old company is retired

Nothing in the app changed. The repo lost `company/` and `scripts/agents/run.mjs` / `scheduled.sh`; `smoke.mjs` and `search-demand.mjs` moved to `scripts/`.

- [x] Done by the Mac session on 2026-12-15, before this commit was pushed: `com.investcalc.agents.operator` unloaded and its plist moved to `~/.investcalc-retired/`; no other Invest Calc launchd job or crontab entry exists. Original step: unload and delete the launchd jobs that ran the old operator and the daily smoke check, or they will fail every Friday now that `scripts/agents/scheduled.sh` is gone: `launchctl bootout gui/$(id -u) ~/Library/LaunchAgents/com.investcalc.agents.operator.plist` (and the smoke job's plist if there is one, `ls ~/Library/LaunchAgents | grep -i investcalc`), then remove the plists. `~/.config/invest-calc/agents.env` is no longer used; delete it if nothing else reads it.
- [ ] Delete the local `agent-ops` branch after pulling `main` (it is behind `main`).
- [ ] `node scripts/smoke.mjs` prints `OK`.

## Test by hand (any iOS build)

1. Launch on an iPhone on the current iOS (iOS 27 ends an app built with its SDK that has no scene; this one has `SceneDelegate.swift`).
2. A market index replay (S&P 500, a start year) shows a chart and numbers.
3. A projection shows the range of futures, not a single number.
4. "Share this report" opens the share sheet.
