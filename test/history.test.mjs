// Run with `npm test` (Node 23.6+ loads the TypeScript source directly).
import assert from "node:assert/strict";
import test from "node:test";
import { backtest, formatDuration, monthsBetween } from "../src/lib/history.ts";

const inputs = {
  initial: 1000,
  monthly: 0,
  years: 10,
  returnPct: 7,
  volatilityPct: 15,
  feePct: 0,
  inflationPct: 0,
  contributionGrowthPct: 0,
};

const series = (closes, start = 2000) =>
  closes.map((close, i) => ({
    date: `${start + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`,
    close,
  }));

test("worst drop records the high, the low and the month the price was back", () => {
  const { worstDrop } = backtest(series([100, 120, 90, 60, 80, 110, 125, 130]), inputs);
  assert.equal(worstDrop.from, "2000-02");
  assert.equal(worstDrop.to, "2000-04");
  assert.equal(worstDrop.recovered, "2000-07");
  assert.ok(Math.abs(worstDrop.depth - 0.5) < 1e-9);
});

test("worst drop has no recovery when the price never gets back", () => {
  const { worstDrop } = backtest(series([100, 120, 60, 80, 100]), inputs);
  assert.equal(worstDrop.recovered, null);
});

test("a rising series has no drop", () => {
  assert.equal(backtest(series([100, 101, 102, 103]), inputs).worstDrop, null);
});

test("months and durations", () => {
  assert.equal(monthsBetween("2007-10", "2009-03"), 17);
  assert.equal(monthsBetween("2009-03", "2013-03"), 48);
  assert.equal(formatDuration(1), "1 month");
  assert.equal(formatDuration(7), "7 months");
  assert.equal(formatDuration(12), "1 year");
  assert.equal(formatDuration(30), "2.5 years");
  assert.equal(formatDuration(48), "4 years");
});

test("no sentence in the app tells the user what to do with their money", async () => {
  const { readFile, readdir } = await import("node:fs/promises");
  const root = new URL("../src/", import.meta.url);
  const files = await readdir(root, { recursive: true });
  const advice = /you should|stay(ing)? invested|keep investing|don.t sell|buy the dip|price of the long-run/i;
  for (const file of files.filter((f) => /\.tsx?$/.test(f))) {
    const text = await readFile(new URL(file.replaceAll("\\", "/"), root), "utf8");
    assert.doesNotMatch(text, advice, file);
  }
});
