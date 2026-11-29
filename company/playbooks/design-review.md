# Design review playbook

One screen or flow per run. Read only the component files that screen uses.

## Pick the screen

Rotate through: inputs panel (`src/components/Calculator.tsx`,
`NumberField.tsx`), historical results (`HistoryResults.tsx`), future
results (`FutureResults.tsx`), the chart (`ChartFrame.tsx`), shared bits
(`ui.tsx`). Start where the last report left off; if no report, start with
the inputs panel.

## Check

1. Plain language: does every label and insight read to someone who has
   never invested? Flag jargon without an explanation.
2. Honesty: does the screen show a range or a single number? A single
   number needs a caveat nearby.
3. Mobile: anything narrower than 390px that would clip, wrap badly or need
   a horizontal scroll, judging from the markup and Tailwind classes.
4. Accessibility: labels tied to inputs, chart has `role="img"` and an
   `aria-label` that states the numbers, focus order, contrast of text on
   the page colours (`#F9F9F7` light, `#0D0D0D` dark).
5. Dark mode: any hard-coded colour that ignores the theme tokens.

## Output

One proposal in the report: the finding, why it matters to the user, the
exact file and lines, and a diff. Mark it **Ready for owner** only if the
diff is complete and lint-safe by inspection.
