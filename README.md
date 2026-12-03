# Investment Calculator

An educational sandbox that shows how money could grow in the markets. It is
wholly hypothetical: there are no accounts and nothing can be linked. The only
thing sent to the server is an index or ticker symbol, to fetch its price
history.

## What it does

- Offers three kinds of investment: your own return assumption, a market index
  (S&P 500, Dow Jones, Nasdaq), or any ticker symbol.
- For an index or ticker, looks back (the plan replayed against real monthly
  prices) and looks ahead (a projection based on its historical growth and
  volatility).
- Projects a balance from a starting amount, monthly contributions, a
  timeframe, and an assumed average return.
- Runs 1,000 randomized market histories to show the range of outcomes, not
  just the average.
- Accounts for fees, inflation ("today's dollars"), and yearly contribution
  raises.
- Stores the scenario in the URL hash so it can be shared as a link.

## Development

```bash
npm run dev
```

- `src/lib/simulate.ts` holds all the math (steady projection and Monte Carlo).
- `src/lib/history.ts` holds the historical math (stats and the replay).
- `src/lib/yahoo.ts` is the price data provider, served through
  `src/app/api/history/route.ts`. It uses Yahoo Finance's unofficial chart
  endpoint; swap this one file to change providers.
- `src/components/Calculator.tsx` is the inputs panel and scenario state;
  `FutureResults.tsx` and `HistoryResults.tsx` are the two result views.
- `src/components/ChartFrame.tsx` is the shared SVG chart frame (axes,
  crosshair, tooltip).

## Agent-run operations (`company/`)

The project is maintained like a very small company run by a single agent:

- `company/charter.md` is read first by every run and holds the hard limits
  (no commits, no store changes, no public posts, no data collection, writes
  only under `company/` and `store/`). `company/goals.md` is what runs are
  measured against. `company/playbooks/` holds the procedures.
- `scripts/agents/run.mjs <playbook>` is the only way a run starts. It
  enforces the budget in `company/budget.json`: 5% of the owner's weekly
  Claude budget across all runs in a week, plus a per-run turn, dollar and
  time limit. When the cap is reached it writes `company/approvals/` and
  stops; add an approval entry to `budget.json` to continue. Use
  `--dry-run` to see the week's standing without launching.
- `company/agent-settings.json` is the permission list the run gets.
- `scripts/agents/smoke.mjs` checks the price data source without a model.
- Reports land in `company/reports/`.
- On the owner's Mac, launchd runs `scripts/agents/scheduled.sh operator`
  every Friday at 6pm (`~/Library/LaunchAgents/com.investcalc.agents.operator.plist`).
  It passes `--max-usage 90`, which skips the run when the Claude
  subscription's weekly usage, across all work, is 90% or more.

```bash
node scripts/agents/run.mjs operator --dry-run
node scripts/agents/run.mjs operator
```

## iOS and Android apps

The apps are this site wrapped with Capacitor (`ios/` and `android/`).

```bash
npm run build:ios       # static export, synced into the Xcode project
npm run build:android   # static export, synced into the Android project
```

In the apps there is no server, so `src/lib/lookup.ts` fetches price
history directly (`NEXT_PUBLIC_NATIVE=1`, see `src/lib/native.ts`).

### iOS

Archive the "Invest Calc" scheme from `ios/App/App.xcworkspace` in Xcode (or
with `xcodebuild`, exporting with `store/ExportOptions.plist`) and upload it
to App Store Connect. The app uses the UIScene lifecycle (`SceneDelegate.swift`),
which builds with the iOS 27 SDK require.

- `store/listing.json` holds the App Store listing text and screenshot
  list; `store/asc.mjs` pushes it through the App Store Connect API (run it
  with no arguments for usage). For an update, start with
  `node store/asc.mjs version <x.y>`.

### Android

Open `android/` in Android Studio, or build from the command line with the
Android SDK installed and `JAVA_HOME` pointing at a JDK 17+ (Android
Studio ships one in its `jbr` folder):

```bash
cd android
./gradlew assembleDebug     # android/app/build/outputs/apk/debug/app-debug.apk
./gradlew bundleRelease     # android/app/build/outputs/bundle/release/app-release.aab
```

Release builds are signed with the upload key in `upload-keystore.jks`, using
the details in `keystore.properties` (both at the repository root, neither
committed). Keep a backup of both: Google Play only accepts updates signed
with the same upload key. Raise `versionCode` in `android/app/build.gradle`
for every upload.

Gradle finds the SDK through `ANDROID_HOME` or an `android/local.properties`
file with `sdk.dir=...` (not committed).

- The launcher icon and splash screens are generated from `assets/` (derived
  from the iOS artwork) with `npx @capacitor/assets generate --android`.
- `MainActivity` keeps the system bars matched to the page when the device
  switches between light and dark mode.
