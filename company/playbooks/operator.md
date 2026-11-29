# Operator playbook (weekly)

You are the one agent that runs the company for this week. Follow the steps
in order. Each step says what to read so you do not read more than needed.

## 1. Orient (read only these)

- `company/charter.md` (already read), `company/goals.md`
- The most recent file in `company/reports/`, if any
- `company/competitors.md`, if it exists
- `README.md` for the repo layout. Do not read `src/` yet.

## 2. Health (cheap, do every run)

- Run `node scripts/agents/smoke.mjs`. Record its one-line result.
- Run `npm run lint`. Record pass/fail and the first error if any.
- Run `gh issue list --limit 20 --state open`. Note anything new.
- Do not run `npm run build` unless the smoke test or lint failed and you
  need it to understand why.

If health is red, that is the run's priority: diagnose, write a proposal
with the exact fix, and shorten every later step.

## 3. Support (short)

For each open issue or review that needs a reply, draft the reply in the
report under Proposals. Stay inside the charter: explain, never advise.

## 4. Monthly items (only on the first run of a calendar month, or if the
report that would cover them does not exist yet)

- Follow `company/playbooks/marketing.md` section "Competitor scan".
- Follow `company/playbooks/marketing.md` section "Listing review".

## 5. One improvement

Pick at most one of these, the one that moves a goal in `company/goals.md`
the most this week, and produce a proposal that the owner can act on in
under 15 minutes:

- a design finding from `company/playbooks/design-review.md`
- a release step from `company/playbooks/release.md`
- a goal-4 fallback data source investigation
- a listing copy change from the marketing playbook

Read only the source files the proposal needs. Describe code changes with
exact file paths and a diff; do not edit `src/`.

## 6. Report and stop

Write `company/reports/YYYY-MM-DD-operator.md` in the charter's format. Keep
it under 120 lines. Then stop. Do not start another improvement.
