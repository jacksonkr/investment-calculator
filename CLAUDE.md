@AGENTS.md

# CLAUDE.md

Guidance for Claude Code working in this repo. `README.md` has the layout and the build commands; this file holds the rules and the state that are not obvious from the code.

## What this is

Invest Calc ("Invest Calc: Compound Interest" on the App Store) is an educational sandbox that shows how money could grow in the markets: a steady projection, 1,000 simulated futures, and a replay of real index or ticker history. It is wholly hypothetical. There are no accounts, nothing can be linked, and the only thing that leaves the device is the symbol being looked up.

The web app is Next.js (`src/`); the iOS and Android apps are Capacitor 7 wrappers of its static export (`npm run build:native`, `webDir: out`). In the apps there is no server: `src/lib/lookup.ts` fetches price history directly (`NEXT_PUBLIC_NATIVE=1`, `src/lib/native.ts`); on the web it goes through `src/app/api/history/route.ts`.

**Since 2026-12-15 it is one of the Blue RnD utility apps** (with Img2Gif, Vid2Gif, img-2-pdf and Wiki Reader Plus), run by the agent team in `C:\Users\Jackson\Documents\Sites\clients\bluernd.com` (`portfolio/apps.md` is the registry; the rules in that folder's `CLAUDE.md` apply here too). The repo stays where it is, in `jacksonkr.com/investment-calculator`, on GitHub. Until that day it had its own single-agent "company" (`company/`, a budget-capped weekly operator run from launchd on the Mac); the owner retired it and the team took over. What it learned is kept below and in the team's `portfolio/` folder: `research/2026-11-28-invest-calc-competitors.md`, `research/2026-11-28-invest-calc-search-demand.md` and `reports/2026-11-2{8,9}-invest-calc-operator.md`.

## Scope that never changes (from the old charter)

- **Educational only.** Copy explains how compounding, fees, inflation and volatility work. It never recommends a security, a fund, a strategy or a timing, and never tells a user what to do with their money. No claims about returns, no "grow your wealth", no comparisons to advisors. This holds for listings, release notes and review replies too.
- **Honest ranges.** Show medians, good runs and bad runs, never a single rosy number. A single number needs a caveat nearby.
- **No accounts, no account linking, no analytics, no data collection.** The App Privacy and Data safety answers say nothing is collected, and that stays true. This is why Invest Calc differs from its siblings in two ways (owner's decisions, 2026-12-15): **no rewarded ad** (AdMob would collect device identifiers) and **no Sentry**.
- Anything about privacy, data, legal, or a claim of financial loss goes to the owner, with no drafted reply.

## Support (owner's decision, 2026-12-15; NOT BUILT YET)

Like the siblings, except for the ad and Windows:

- **iOS**: a tip through Apple In-App Purchase (three consumables). **Android**: a tip through Google Play Billing (three consumables `tip_small|medium|large`, Billing Library 8 or later). Nothing else: **no rewarded ad, no Windows version, no external donation link anywhere** (Apple 3.1.1, Play Payments policy).
- A tip unlocks nothing. Asked once, at the moment of value (a finished replay or projection), inline and never a dialog; the thank-you is a short line, not a dialog. When the store returns no products, no tip button is shown.
- One tested switch decides what a platform shows (`platformBehaviour` / `supportOptionsFor` in the siblings); do not branch on the platform anywhere else. Rate and Tell a friend and "More from Blue RnD" follow the siblings' store-link rule: only the running platform's own store, only apps live there.
- Purchases go through Apple and Google; the app itself still collects nothing. Re-check the App Privacy and Data safety answers when tips ship, but do not add a data type the app does not collect.

## State (2026-12-15)

| Platform | State |
|---|---|
| iOS | Live as "Invest Calc: Compound Interest", **1.1** (2026-12-01), seller Media Jack Agency, App Store id 6817858884, bundle id `com.jacksonkr.InvestmentCalculator`, iOS 15.0+, 0 ratings. Already uses the scene lifecycle (`SceneDelegate.swift`, `363b528`). |
| Android | Live on Google Play as "Invest Calc", **1.0** (2026-10-06, as the public page showed on 2026-12-18: no Android 1.1 has been released), developer account Media Jack Agency (Play Console app 4972399813726915667). Application id `com.jacksonkr.investmentcalculator`, `versionCode 3`, `versionName "1.1"` in the repo. The team's `play-uploader` service account has had access to it since 2026-12-17. Upload key `upload-keystore.jks` + `keystore.properties` at the repo root (gitignored). |
| Web | Next.js app; where it is hosted is not recorded here. |
| Windows | None, by decision. |

## How the work is organised

- **`main` is the only branch.** (`agent-ops` was the old company's branch; it is behind `main` and can be deleted.)
- **The repo is public.** Never commit a key, a token, a keystore, or anything from `~/.config`.
- **Two machines.** The Mac builds and uploads iOS (and holds the App Store Connect key for `store/asc.mjs`); the Windows PC builds Android. `docs/mac-checklist.md` lists what the Mac must build and check after a pull. Keep it current in the same commit as any change that reaches iOS.
- **Versions** today are typed by hand (`versionCode`/`versionName` in `android/app/build.gradle`, `MARKETING_VERSION`/`CURRENT_PROJECT_VERSION` in `ios/App/App.xcodeproj/project.pbxproj`, which say 1.1 / 1). The family rule is the git commit count, `1.1.<count>` here (1.1 is live; the count was 18 on 2026-12-15, above `versionCode 3`). Moving to it is open work: a Gradle `gitCommitCount()` as in Img2Gif and an Xcode "Set Build Version from Git" build phase on the Mac.
- **A release build is launched on a device before it is uploaded**, on both platforms, and on iOS on a phone on the current iOS.
- `git push`, merging, store submissions, listing changes going live and anything that spends money are the owner's, as for every Blue RnD app. Commit messages carry no Co-Authored-By or "Generated with" line.

## Never read

`keystore.properties`, `upload-keystore.jks`, `*.pem`, `*.p8`, `android/local.properties`, any `.env*`, `~/.appstoreconnect/**`, `~/.config/google-play/**`. Check that a signing file exists with `ls` only.

## Commands

```sh
npm run dev
npm run lint
npm run typecheck
npm test                      # node:test on src/lib (test/*.test.mjs)
npm run build                 # web
npm run build:android         # static export synced into android/
npm run build:ios             # static export synced into ios/ (Mac)
cd android && ./gradlew bundleRelease     # JAVA_HOME = Android Studio's jbr
npm run store:screenshots     # regenerates App Store and Play screenshots from the app build
node scripts/smoke.mjs        # model-free check that the price source answers
node scripts/search-demand.mjs   # App Store + Google autocomplete for 20 seed terms -> docs/search-demand.{md,json}
```

`npm test` covers the worst-drop and recovery math in `src/lib/history.ts` and guards `src/` against advice wording; `src/lib/simulate.ts` has no tests yet.

Store tooling in the repo: `store/asc.mjs` (App Store Connect API: `version`, `listing`, `screenshots`, `build`, `status`, `submit`; Mac only, key in `~/.appstoreconnect/`) and `store/play/publish.mjs` (Play listing text and graphics; dry run unless `--commit`; defaults to `~/.config/google-play/service-account.json`, which was never created). For uploads and releases the team uses its own `portfolio/tools/play-upload.mjs` with the `play-uploader` service account (access since 2026-12-17). The Play contact email is `developer@bluernd.com`, as on every Blue RnD app; `store/play/listing.json` holds the same address, so `publish.mjs --commit` does not put another one back.

## Things learned by the old operator (2026-11-28 to 2026-12-03)

- **The price source is the biggest single risk.** `src/lib/yahoo.ts` uses Yahoo Finance's unofficial chart endpoint (swap that one file to change providers). Monthly history starts in **1985-01** for `^GSPC` and **1988-01** for the total-return `^SP500TR` the app now uses (smoke check, 2026-12-15), because that is Yahoo's limit, not the request (it already asks from 1900). Web competitors go back to 1871/1927. A second source would fix both resilience and depth; candidates noted but **not verified and licence terms not read**: the Shiller long-run S&P series (Yale) and Stooq CSV. FRED's S&P 500 covers only about ten years.
- **The index replay uses the total-return series `^SP500TR`** (dividends reinvested, `b38f30d`); links and saved scenarios naming `^GSPC` are mapped to it. In the look-back mode the time field is a start year.
- **Search demand** (autocomplete, 2026-11-28): people type "if I invested $1000 in X 20 years ago", "with dividends reinvested" (now done) and "with withdrawals" (a withdrawal phase is an open proposal). Recurring words: stock, invested, compound interest, growth, retirement, simulator, S&P 500.
- **Competitors** (iOS and web only; no Play results surfaced): compound-interest calculators project one line forward; "what if I invested" apps look back, usually for one lump sum. **None pairs a real-history replay with a 1,000-run range of futures**, which is Invest Calc's edge. What they have that it lacks: goal solving ("how long until X", "what rate is needed") and pre-1985 data.
- **Listing rules it worked to**: the title stays "Invest Calc"; the first sentence of each description says what the user can do in under 15 words ("Replay a monthly plan against real S&P 500 history, then see 1,000 possible futures."); keywords and the Play short description mention compound interest, investment calculator, S&P 500, what if, historical; screenshots 1 and 2 show the historical replay and the range of futures.
- **Deadlines it tracked**: iPhone Duo screenshots become mandatory for iOS 27.1 SDK builds from April 2027; Play target API 36 is set in `android/variables.gradle`.
- **Still open from its reports**: App Store Connect and Play reporting access for downloads, crashes and ratings (the team reads the consoles instead, `portfolio/reports/`); the iOS listing file once said "Invest-Calc" while everything else says "Invest Calc" (the live name is "Invest Calc: Compound Interest").
- **Play needs a financial features declaration** (set by hand in Play Console): educational, no financial services.

## On the Mac

Prompt to paste into Claude Code on the Mac, from this repo's folder:

```text
Read CLAUDE.md and docs/mac-checklist.md. Pull `main`, then work through the
checklist's open section in order. Stop at the first step that fails and show me
the error before changing anything. Run the app on my iPhone and give me the
"Test by hand" items as a numbered list to do myself. Record what passed and
failed in docs/mac-checklist.md and commit that. Do not archive, upload, submit,
change signing settings, or push.
```
