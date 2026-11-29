// What are people typing? Pulls live autocomplete from the App Store search
// box and Google (web and "app" intent) for a list of seed terms, then writes
// company/search-demand.json and company/search-demand.md. No model, no key.
//
//   node scripts/agents/search-demand.mjs [extra seed terms...]

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT_JSON = join(ROOT, "company", "search-demand.json");
const OUT_MD = join(ROOT, "company", "search-demand.md");

const SEEDS = [
  "investment calculator",
  "compound interest",
  "compound interest calculator",
  "what if i invested",
  "if i invested",
  "s&p 500 calculator",
  "stock calculator",
  "stock growth calculator",
  "retirement calculator",
  "dividend calculator",
  "backtest",
  "savings calculator",
  "portfolio growth",
  "dollar cost averaging",
  "investment growth",
  "money growth",
  "index fund calculator",
  "wealth calculator",
  "how much would i have if i invested",
  "stock market simulator",
  ...process.argv.slice(2),
];

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function appStore(term) {
  // Suggestions shown under the App Store search box, in the order Apple ranks them.
  const url = `https://search.itunes.apple.com/WebObjects/MZSearchHints.woa/wa/hints?clientApplication=Software&term=${encodeURIComponent(term)}`;
  const res = await fetch(url, { headers: { "User-Agent": UA, "X-Apple-Store-Front": "143441-1,29" } });
  if (!res.ok) return { error: `HTTP ${res.status}` };
  const text = await res.text();
  const terms = [...text.matchAll(/<key>term<\/key>\s*<string>([^<]+)<\/string>/g)].map((m) => decode(m[1]));
  return { terms };
}

async function google(term) {
  // Chrome's suggest endpoint also returns a relevance score per suggestion.
  const url = `https://suggestqueries.google.com/complete/search?client=chrome&hl=en&gl=us&q=${encodeURIComponent(term)}`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) return { error: `HTTP ${res.status}` };
  const json = await res.json();
  const terms = json[1] ?? [];
  const scores = json[4]?.["google:suggestrelevance"] ?? [];
  return { terms: terms.map((t, i) => ({ term: t, score: scores[i] ?? null })) };
}

function decode(s) {
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&quot;/g, '"');
}

const results = [];
for (const seed of SEEDS) {
  const [apple, web, app] = await Promise.all([appStore(seed), google(seed), google(`${seed} app`)]);
  results.push({ seed, appStore: apple, google: web, googleApp: app });
  process.stderr.write(`.`);
  await wait(250);
}
process.stderr.write("\n");

// Aggregate: which words keep showing up across every suggestion list.
const stop = new Set(["a", "an", "the", "of", "for", "to", "in", "on", "and", "or", "my", "i", "app", "apps", "calculator", "with", "is", "how", "much", "would", "have", "if", "what"]);
const words = new Map();
const phrases = new Map();
for (const r of results) {
  const all = [...(r.appStore.terms ?? []), ...(r.google.terms ?? []).map((t) => t.term), ...(r.googleApp.terms ?? []).map((t) => t.term)];
  for (const p of all) {
    const key = p.toLowerCase().replace(/\s+app$/, "").trim();
    phrases.set(key, (phrases.get(key) ?? 0) + 1);
    for (const w of key.split(/[^a-z0-9&$%]+/)) if (w && !stop.has(w)) words.set(w, (words.get(w) ?? 0) + 1);
  }
}
const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);

const today = new Date().toISOString().slice(0, 10);
mkdirSync(dirname(OUT_JSON), { recursive: true });
writeFileSync(OUT_JSON, JSON.stringify({ date: today, seeds: SEEDS, results, topWords: top(words, 40), topPhrases: top(phrases, 40) }, null, 2) + "\n");

const md = [];
md.push(`# Search demand, ${today}`, "");
md.push("Live autocomplete, which reflects what people type most. App Store hints are", "ranked by Apple; Google rows carry Google's own relevance score. Rerun with", "`node scripts/agents/search-demand.mjs`.", "");
md.push("## Words that recur across every list", "");
md.push("| word | hits |", "|---|---|", ...top(words, 25).map(([w, c]) => `| ${w} | ${c} |`), "");
md.push("## Phrases that recur", "");
md.push("| phrase | hits |", "|---|---|", ...top(phrases, 25).map(([p, c]) => `| ${p} | ${c} |`), "");
md.push("## By seed term", "");
for (const r of results) {
  md.push(`### ${r.seed}`, "");
  md.push(`- App Store: ${r.appStore.error ?? (r.appStore.terms.length ? r.appStore.terms.join("; ") : "no suggestions")}`);
  md.push(`- Google: ${r.google.error ?? (r.google.terms.length ? r.google.terms.map((t) => `${t.term}${t.score != null ? ` (${t.score})` : ""}`).join("; ") : "no suggestions")}`);
  md.push(`- Google "${r.seed} app": ${r.googleApp.error ?? (r.googleApp.terms.length ? r.googleApp.terms.map((t) => t.term).join("; ") : "no suggestions")}`, "");
}
writeFileSync(OUT_MD, md.join("\n") + "\n");

const prev = (() => { try { return JSON.parse(readFileSync(OUT_JSON, "utf8")); } catch { return null; } })();
console.log(`wrote company/search-demand.md and .json (${results.length} seeds${prev ? "" : ""})`);
console.log("top words:", top(words, 12).map(([w, c]) => `${w}(${c})`).join(" "));
