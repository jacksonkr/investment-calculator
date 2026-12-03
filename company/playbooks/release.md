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

## Release checklist for the owner's Mac

The Mac builds both apps. Write this checklist into the report with the
values filled in; check only what can be checked by reading files.

Before building (check and report each):

- `ios/App/App/Info.plist` has `UIApplicationSceneManifest` and
  `ios/App/App/SceneDelegate.swift` exists. Apps built with the iOS 27 SDK
  crash at launch without the scene lifecycle.
- `ios/App/Podfile` raises every pod to iOS 15.0; Xcode 27 rejects lower.
- `keystore.properties` and `upload-keystore.jks` exist at the repo root
  (check existence with `ls` only; never open them).
- Versions agree: `MARKETING_VERSION` in the iOS project and `versionName`
  in `android/app/build.gradle`; `versionCode` is above the last upload.
- `store/listing.json` has `whatsNew` and `store/play/listing.json` has
  `releaseNotes` for this version, under 500 characters.

Steps for the owner (or an interactive session the owner approves):

1. `npm run build:ios`, then archive the "Invest Calc" scheme from
   `ios/App/App.xcworkspace` (the workspace, not the project) and export with
   `store/ExportOptions.plist`. Upload uses the Xcode account signed in on the
   Mac; the App Store Connect API key cannot cloud-sign.
2. Test the build on an iPhone Duo simulator, folded and unfolded, and on an
   iOS 17 simulator: launch, a market index replay, "Share this report".
3. If the release changes anything a screenshot shows, `npm run
   store:screenshots` regenerates all of them (App Store and Play) from the
   app build; check them by eye.
4. `node store/asc.mjs version <x.y>`, `listing`, `screenshots`, `build <n>`,
   `status`, then `submit` only with the owner's go-ahead. Screenshots can't
   change once a version is in review.
5. `npm run build:android`, then `cd android && ./gradlew bundleRelease`
   with `JAVA_HOME` set to Android Studio's `jbr`; upload the bundle in Play
   Console. `store/play/publish.mjs listing` (dry run first) for the text.
6. iPhone Duo screenshots become mandatory for iOS 27.1 SDK builds from
   April 2027: flag it in "Needs the owner" before the first spring release.
