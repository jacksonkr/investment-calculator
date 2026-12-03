# Marketing playbook

Everything here is educational marketing: we explain what the app teaches.
No claims about returns, no "grow your wealth", no comparisons to advisors.

## Search demand (monthly, do this first)

Run `node scripts/agents/search-demand.mjs`. It pulls live App Store and
Google autocomplete for twenty seed terms and writes
`company/search-demand.md`. Read only the two summary tables and the seeds
that changed. In the report, name the three phrases with the most demand
that the app already serves and the one it does not. Listing edits below
must use the exact wording people type, as shown there.

## Competitor scan (monthly)

Goal: know who a user sees when they search for what we do, and what they
ship that we do not.

1. Web search, at most six searches total, for terms a user would type in
   the App Store and Google Play. Start from the top phrases in
   `company/search-demand.md`; fall back to "compound interest calculator
   app", "investment calculator app", "what if I had invested calculator",
   "S&P 500 historical calculator app", "stock backtest calculator app",
   "retirement growth calculator app".
2. For the five apps that recur most, note: name, store(s), price or ads,
   rating and review count if visible, the three features they lead with,
   and one complaint that recurs in their reviews if you can see any.
3. Write or update `company/competitors.md` with a table and a dated
   "What changed since last scan" section. Keep it under 80 lines.
4. In the report, state the single biggest gap in either direction: a
   feature they all have that we lack, or a feature we have that none of
   them show.

## Listing review (monthly)

Read `store/listing.json` (App Store) and `store/play/listing.json` (Play).
Check, and propose edits in the report, for:

- Title and subtitle use the phrases from the competitor scan that fit our
  scope. Title stays "Invest Calc: Compound Interest" in both stores (the
  App Store name "Invest Calc" alone was taken; 1.0 shipped as "Invest-Calc").
- The first sentence of each description says what the user can do in
  under 15 words.
- No sentence could be read as investment advice or a performance promise.
- Screenshots 1 and 2 show the historical replay and the range of futures.
- Keywords (iOS) and short description (Play) mention: compound interest,
  investment calculator, S&P 500, what if, historical.

Edits to `store/**` are allowed. Note every edit in the report; the owner
publishes them.

## Website SEO (quarterly, only if asked)

Page title, meta description, one explanatory paragraph above the fold,
Open Graph image. Propose, do not edit `src/`.
