# Release playbook

The owner builds, signs and submits. This playbook prepares everything so
that takes them a few minutes, and tracks store deadlines.

## Every run: deadline watch

- Google Play target API level: new apps and updates must target the API
  level Play requires by its yearly deadline (currently targetSdk 36 is
  set in `android/variables.gradle`). If a web search shows a new
  requirement with a date, record it under "Needs the owner".
- Apple: minimum Xcode and SDK for submissions changes each spring. Same
  rule.
- Capacitor major versions: note when a new major is out; do not upgrade.

## When the owner asks for a release

Produce, in the report, a checklist with exact values:

1. `versionCode` in `android/app/build.gradle` raised by one;
   `versionName` and the iOS `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION`
   in `ios/App/App.xcodeproj/project.pbxproj` consistent.
2. Changelog paragraph for both stores, under 500 characters, educational
   tone.
3. Commands: `npm run build:android` then `cd android && ./gradlew
   bundleRelease`; `npm run build:ios` then archive in Xcode.
4. Anything in `store/` that changed since the last release and must be
   re-uploaded.

Never run the build commands yourself; they are the owner's.
