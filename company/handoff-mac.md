# Handoff: run Invest Calc operations from the Mac

Paste everything below the line into Claude Code, started inside this repo on
the Mac, after `git pull` has brought in the `company/` folder.

---

You are taking over the agent-run operations of this app from a Windows PC.
This Mac becomes the only machine that runs them, because it can build both the
iOS and Android apps and already holds the App Store Connect key. Read
`README.md` (section "Agent-run operations"), `company/charter.md`,
`company/goals.md`, every file in `company/playbooks/`, `company/budget.json`,
`company/agent-settings.json`, `scripts/agents/run.mjs`,
`scripts/agents/smoke.mjs`, `scripts/agents/search-demand.mjs`,
`store/asc.mjs` and `store/play/publish.mjs` before changing anything.

## What this setup is

One operator agent, launched headless by a deterministic runner
(`node scripts/agents/run.mjs operator`), follows the playbooks, writes a
report to `company/reports/`, and stops. The runner enforces the money rules;
the agent never sees `company/budget.json`. The hard limits in the charter are
not negotiable: the agent never commits, pushes, publishes to a store, posts,
emails, adds analytics, spends money, or reads signing material. Store pushes
and app releases are always a human step that I approve explicitly, each time.

## Budget rule, in my words

The operator may use at most 5% of my weekly Claude budget. When the ledger in
`company/budget.json` reaches that cap, runs stop and I approve more by hand
(the runner writes `company/approvals/<week>-PENDING.md` with the exact JSON to
add, and emails me if `AGENT_ALERT_EMAIL` and `RESEND_API_KEY` are set).
`weekly_budget_usd` is still a placeholder of 100 with
`weekly_budget_provisional: true`. Ask me for the real weekly figure, set it,
flip the flag to false, and leave `cap_pct` at 5.

## What to do on this Mac, in order

1. **Prove the pieces work here.** Run `node scripts/agents/smoke.mjs`,
   `node scripts/agents/search-demand.mjs`, `node store/asc.mjs status`, and
   `node scripts/agents/run.mjs operator --dry-run`. The runner's non-Windows
   spawn path has never been exercised; fix it if `claude` does not launch.
   Confirm `claude` is on PATH for a non-interactive shell, because launchd
   will not have my shell profile.

2. **Store credentials.** The App Store Connect key should already be at
   `~/.appstoreconnect/private_keys/` with `ASC_KEY_ID` and `ASC_ISSUER_ID`
   set. Never print the key, the IDs, or any token. Google Play has no
   credentials yet on any machine: tell me the exact steps (Google Cloud
   service account, JSON key to `~/.config/google-play/service-account.json`,
   invite in Play Console with "Manage store presence" and "View app
   information") and wait for me. Then `node store/play/publish.mjs status`.
   Add deny rules for `Read(**/*.p8)`, `Read(~/.appstoreconnect/**)` and
   `Read(~/.config/google-play/**)` to `company/agent-settings.json`.

3. **Android signing.** `keystore.properties` and `upload-keystore.jks` are
   gitignored and live only on the PC. I will copy them into the repo root here
   myself. Do not ask me to paste their contents, and never read them; just
   check they exist when the release checklist needs them.

4. **Schedule it.** Create a launchd user agent that runs
   `node scripts/agents/run.mjs operator` once a week (Monday 08:00 local is
   fine) and a second one that runs `node scripts/agents/smoke.mjs` daily. Use
   a small wrapper script in `scripts/agents/` that sources
   `~/.config/invest-calc/agents.env` (for `AGENT_ALERT_EMAIL` and
   `RESEND_API_KEY`, which I will fill in) so secrets stay out of the plist and
   the repo. Log to `company/.last-run.log`, which is already gitignored. Show
   me the plist before loading it.

5. **Ledger and reports.** `company/budget.json` and `company/reports/` change
   with every run. Default: they stay local until I review and commit them. Do
   not add auto-commit to the runner unless I ask.

6. **Extend the release playbook for this machine only as a checklist.** The
   Mac can run `npx cap sync`, Gradle and Xcode builds, but the operator agent
   still must not build or submit; it may only check deadlines and version
   numbers and write the steps I should run. Keep that boundary.

7. **Retire the PC.** Once a dry run and one real run succeed here, tell me,
   and I will stop the runner on the Windows PC so there is a single ledger.

## Open items the last report raised

- Approve or reject the listing edits already staged in `store/listing.json`
  and `store/play/listing.json` (keywords, short description, first sentence).
  Publishing them is my decision; when I say go, use the scripts' dry-run first.
- Confirm the public name: "Invest-Calc" in the iOS listing file versus
  "Invest Calc" everywhere else.
- Goal 3 (metrics into `company/scoreboard.json`) needs store reporting API
  access; propose the minimal read-only key for each store.
- Search demand (see `company/search-demand.md`) says people type
  "if I invested $1000 in X 20 years ago", "with dividends reinvested", and
  "with withdrawals". The two product proposals from that are: use the S&P 500
  total-return series (^SP500TR or SPY) for the index option, and add a
  withdrawal phase. Treat them as proposals for me, not work to start.

## House rules

- Commit messages are mine: no Co-Authored-By trailer, no "Generated with"
  line. Commit and push only when I say so; the repo is public.
- Never echo credential values, key IDs, or file contents of signing material.
- Keep the app educational only: no advice language, no accounts, no data
  collection.
