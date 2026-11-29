// Deterministic runner for the company's agent runs.
//
//   node scripts/agents/run.mjs <playbook> [--dry-run]
//
// Owns the budget: reads company/budget.json, refuses to start a run that
// would take the week past the cap, launches `claude -p` with hard turn and
// dollar limits, records the cost, and asks the owner for approval when the
// cap is reached. The agent itself never sees this file.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const BUDGET = join(ROOT, "company", "budget.json");
const SETTINGS = join("company", "agent-settings.json");
const REPORTS = join(ROOT, "company", "reports");
const APPROVALS = join(ROOT, "company", "approvals");

const [playbook, ...flags] = process.argv.slice(2);
const dryRun = flags.includes("--dry-run");
if (!playbook || !existsSync(join(ROOT, "company", "playbooks", `${playbook}.md`))) {
  console.error("usage: node scripts/agents/run.mjs <playbook> [--dry-run]");
  console.error("playbooks:", readdirSync(join(ROOT, "company", "playbooks")).map((f) => f.replace(/\.md$/, "")).join(", "));
  process.exit(64);
}

const budget = JSON.parse(readFileSync(BUDGET, "utf8"));
const cfg = budget.runs_config[playbook];
if (!cfg) die(`no runs_config entry for "${playbook}" in company/budget.json`);

// ---- Week and cap -----------------------------------------------------------

const now = new Date();
const weekStart = startOfWeek(now, budget.week_starts_on);
const weekKey = weekStart.toISOString().slice(0, 10);
const runsThisWeek = budget.runs.filter((r) => new Date(r.started) >= weekStart);
const spent = round(runsThisWeek.reduce((s, r) => s + (r.cost_usd ?? 0), 0));
const baseCap = round((budget.weekly_budget_usd * budget.cap_pct) / 100);
const extra = round(
  budget.approvals.filter((a) => a.week_of === weekKey).reduce((s, a) => s + (a.extra_usd ?? 0), 0),
);
const cap = round(baseCap + extra);
const remaining = round(cap - spent);

console.log(`[runner] week of ${weekKey}: spent $${spent} of $${cap} cap (${budget.cap_pct}% of $${budget.weekly_budget_usd}${extra ? ` + $${extra} approved` : ""})`);
if (budget.weekly_budget_provisional) {
  console.log("[runner] weekly_budget_usd is provisional; calibrate it against the status line's seven-day usage and set weekly_budget_provisional to false.");
}

const MIN_RUN = 0.5;
if (remaining < MIN_RUN) {
  requestApproval(`Weekly cap reached: $${spent} spent of $${cap}. Remaining $${remaining} is below the $${MIN_RUN} minimum for a run.`);
  process.exit(2);
}

const perRun = Math.min(cfg.max_budget_usd, remaining);
const lastReport = latestReport();
console.log(`[runner] launching "${playbook}" on ${cfg.model}: max ${cfg.max_turns} turns, max $${perRun}, ${cfg.max_minutes} min`);
if (dryRun) {
  console.log("[runner] dry run, not launching.");
  process.exit(0);
}

// ---- Launch -----------------------------------------------------------------

const prompt = [
  `You are the ${playbook} for Invest Calc. Today is ${now.toISOString().slice(0, 10)}.`,
  `Read company/charter.md first and obey it. Then follow company/playbooks/${playbook}.md step by step.`,
  `Hard limits for this run: about $${perRun} of estimated usage and ${cfg.max_turns} turns. The run is cut off when either is reached, so write the report early and refine it.`,
  lastReport ? `The previous report is company/reports/${lastReport}.` : "There is no previous report; this is the first run.",
  `Finish by writing company/reports/${now.toISOString().slice(0, 10)}-${playbook}.md in the charter's report format, then stop.`,
].join("\n");

const args = [
  "-p",
  "--output-format", "json",
  "--model", cfg.model,
  "--max-turns", String(cfg.max_turns),
  "--max-budget-usd", String(perRun),
  "--settings", SETTINGS,
];

// Strip the parent Claude Code session's variables so a nested launch works
// the same from a terminal, a scheduler, or another session.
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("CLAUDE")));

const started = new Date();
// On Windows `claude` may be a .cmd shim or a native .exe; letting the shell
// resolve it handles both. The prompt travels over stdin, so every argument
// is a plain token that can be quoted safely.
const child =
  process.platform === "win32"
    ? spawn(["claude", ...args].map((a) => `"${a}"`).join(" "), { cwd: ROOT, env, shell: true, stdio: ["pipe", "pipe", "inherit"] })
    : spawn("claude", args, { cwd: ROOT, env, stdio: ["pipe", "pipe", "inherit"] });
child.stdin.end(prompt);

let stdout = "";
child.stdout.on("data", (d) => (stdout += d));
const timer = setTimeout(() => {
  console.error(`[runner] ${cfg.max_minutes} minutes elapsed; stopping the run.`);
  child.kill();
}, cfg.max_minutes * 60_000);

child.on("close", (code) => {
  clearTimeout(timer);
  const ended = new Date();
  let result = null;
  try {
    result = JSON.parse(stdout.trim().split("\n").filter(Boolean).at(-1));
  } catch {
    // No parseable result: the run was killed or crashed. Charge the per-run
    // cap so the week's accounting errs on the safe side, unless the process
    // died within seconds, which means it never reached the model.
  }
  const launchFailed = !result && code !== null && ended - started < 10_000;
  if (launchFailed) console.error("[runner] claude did not start; nothing was spent.");

  const record = {
    playbook,
    started: started.toISOString(),
    ended: ended.toISOString(),
    minutes: round((ended - started) / 60_000, 1),
    cost_usd: launchFailed ? 0 : round(result?.total_cost_usd ?? perRun),
    turns: result?.num_turns ?? null,
    subtype: result?.subtype ?? (launchFailed ? "launch_failed" : code === null ? "killed_timeout" : `exit_${code}`),
    session_id: result?.session_id ?? null,
    report: existsSync(join(REPORTS, `${now.toISOString().slice(0, 10)}-${playbook}.md`))
      ? `${now.toISOString().slice(0, 10)}-${playbook}.md`
      : null,
  };
  budget.runs.push(record);
  writeFileSync(BUDGET, JSON.stringify(budget, null, 2) + "\n");

  const spentNow = round(spent + record.cost_usd);
  console.log(`[runner] done: ${record.subtype}, ${record.turns ?? "?"} turns, $${record.cost_usd}, ${record.minutes} min, report ${record.report ?? "MISSING"}`);
  console.log(`[runner] week of ${weekKey}: $${spentNow} of $${cap}`);
  if (result?.subtype && result.subtype !== "success") {
    console.log(`[runner] run ended early (${result.subtype}).`);
  }
  if (spentNow >= cap - MIN_RUN) {
    requestApproval(`Weekly cap reached after the ${playbook} run: $${spentNow} of $${cap}.`);
    process.exit(2);
  }
  process.exit(record.report ? 0 : 1);
});

// ---- Helpers ----------------------------------------------------------------

function requestApproval(reason) {
  mkdirSync(APPROVALS, { recursive: true });
  const file = join(APPROVALS, `${weekKey}-PENDING.md`);
  const body = [
    `# Agent runs paused, week of ${weekKey}`,
    "",
    reason,
    "",
    "Runs stay paused until an approval for this week is added to `company/budget.json`:",
    "",
    "```json",
    `{ "week_of": "${weekKey}", "extra_usd": 2, "by": "owner", "note": "" }`,
    "```",
    "",
    `Written ${new Date().toISOString()} by scripts/agents/run.mjs.`,
    "",
  ].join("\n");
  writeFileSync(file, body);
  console.log(`[runner] APPROVAL NEEDED: ${reason}`);
  console.log(`[runner] wrote ${file}`);

  const email = process.env[budget.notify?.email_env ?? ""];
  const key = process.env[budget.notify?.resend_key_env ?? ""];
  if (email && key) {
    fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "Invest Calc agents <onboarding@resend.dev>",
        to: [email],
        subject: `Invest Calc agents paused: weekly cap reached (${weekKey})`,
        text: body,
      }),
    })
      .then((r) => console.log(`[runner] email ${r.ok ? "sent" : `failed (${r.status})`}`))
      .catch((e) => console.log(`[runner] email failed: ${e.message}`));
  } else {
    console.log("[runner] email not configured (set the env vars named in budget.json notify).");
  }

  if (budget.notify?.github_issue) {
    const gh = spawn("gh", ["issue", "create", "--title", `Agent runs paused: weekly cap reached (${weekKey})`, "--body-file", file, "--label", "needs-approval"], { cwd: ROOT, shell: process.platform === "win32", stdio: "inherit" });
    gh.on("close", (c) => console.log(`[runner] gh issue create exited ${c}`));
  }
}

function latestReport() {
  if (!existsSync(REPORTS)) return null;
  return readdirSync(REPORTS).filter((f) => f.endsWith(".md")).sort().at(-1) ?? null;
}

function startOfWeek(d, day = "monday") {
  const names = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const target = Math.max(0, names.indexOf(String(day).toLowerCase()));
  const s = new Date(d);
  s.setHours(0, 0, 0, 0);
  s.setDate(s.getDate() - ((s.getDay() - target + 7) % 7));
  return s;
}

function round(n, places = 2) {
  const f = 10 ** places;
  return Math.round(n * f) / f;
}

function die(msg) {
  console.error(`[runner] ${msg}`);
  process.exit(1);
}
