// Model-free health check for the price data source the app depends on.
// Exit 0 and one line "OK ..." when healthy, exit 1 and "FAIL ..." otherwise.
// Mirrors the request in src/lib/yahoo.ts: full monthly history for the
// S&P 500 total-return index, the app's default.

const symbol = process.argv[2] ?? "^SP500TR";
const url =
  `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}` +
  `?period1=-2208988800&period2=4102444800&interval=1mo`;

const started = Date.now();
try {
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  const ms = Date.now() - started;
  if (!res.ok) fail(`HTTP ${res.status} after ${ms}ms`);

  const json = await res.json();
  const result = json?.chart?.result?.[0];
  if (!result) fail(`no chart.result (error: ${JSON.stringify(json?.chart?.error ?? null)})`);

  const stamps = result.timestamp ?? [];
  const adj = result.indicators?.adjclose?.[0]?.adjclose ?? [];
  const close = result.indicators?.quote?.[0]?.close ?? [];
  const prices = adj.length ? adj : close;
  const valid = prices.filter((p) => typeof p === "number" && Number.isFinite(p)).length;
  const last = stamps.length ? new Date(stamps[stamps.length - 1] * 1000) : null;
  const ageDays = last ? Math.round((Date.now() - last.getTime()) / 86400000) : Infinity;

  // The app's headline feature is a 30-year replay, so that is the hard floor.
  // Yahoo serves ^SP500TR from 1988 (and ^GSPC, which used to go back to
  // 1927, only from 1985), so a shortened series is a warning, not a failure.
  const problems = [];
  const warnings = [];
  if (stamps.length < 361) problems.push(`only ${stamps.length} monthly points (30-year replay needs 361)`);
  if (valid < stamps.length * 0.95) problems.push(`${stamps.length - valid} null prices`);
  if (!adj.length) problems.push("no adjclose series");
  if (ageDays > 45) problems.push(`latest point is ${ageDays} days old`);
  if (result.meta?.instrumentType !== "INDEX") problems.push(`instrumentType=${result.meta?.instrumentType}`);

  const first = stamps.length ? new Date(stamps[0] * 1000) : null;
  const firstTrade = result.meta?.firstTradeDate ? new Date(result.meta.firstTradeDate * 1000) : null;
  if (first && firstTrade && first.getFullYear() - firstTrade.getFullYear() > 5) {
    warnings.push(`history starts ${first.toISOString().slice(0, 7)} although first trade was ${firstTrade.getFullYear()}`);
  }
  for (let i = 1; i < stamps.length; i++) {
    if (stamps[i] - stamps[i - 1] > 40 * 86400) {
      warnings.push("gaps longer than a month in the series");
      break;
    }
  }

  if (problems.length) fail(problems.join("; "));
  console.log(
    `OK ${symbol}: ${stamps.length} monthly points, ${first.toISOString().slice(0, 7)} to ${last.toISOString().slice(0, 7)}, ` +
      `${valid} valid prices, ${ms}ms` + (warnings.length ? `; WARN ${warnings.join("; ")}` : ""),
  );
} catch (e) {
  fail(e?.message ?? String(e));
}

function fail(msg) {
  console.log(`FAIL ${symbol}: ${msg}`);
  process.exit(1);
}
