// Summarise results/test/*.json into results/test/summary.md (pre-registered analysis, see PREREG.md).
import fs from "node:fs";
import path from "node:path";
import { CATEGORIES } from "./score.js";
import { clusterRate, signTest, consistency } from "./stats.js";

const dir = process.argv[2] || "results/test";
const pct = (x) => `${Math.round(x * 100)}%`;
const fmt = (r) => `${pct(r.rate)} [${pct(r.lo)}-${pct(r.hi)}]`;
const cfgs = [];
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const r = JSON.parse(fs.readFileSync(path.join(dir, f)));
  for (const c of r.configs) cfgs.push({ name: r.meta.name, model: r.meta.model, ...c });
}
const rows = [], notes = [];
for (const c of cfgs) {
  if (c.error) { rows.push(`| ${c.name} | ${c.dtype} | - | load failed: ${String(c.error).slice(0, 70).replace(/\|/g, "/")} |||||||| |`); continue; }
  const R = c.records;
  const cat = (k) => fmt(clusterRate(R.filter((r) => r.category === k)));
  const forced = R.filter((r) => (r.category === "missing_arg" || r.category === "no_tool"));
  const forcedRate = forced.filter((r) => r.outcome === "forced_call").length / forced.length;
  const cons = consistency(R);
  rows.push(`| ${c.name} | ${c.dtype} | ${c.shots} | ${pct(R.filter((r) => r.parsed_ok).length / R.length)} | ${cat("clear")} | ${cat("distractor")} | ${cat("missing_arg")} | ${cat("no_tool")} | ${fmt(clusterRate(R))} | ${fmt(clusterRate(R, { key: "correct_strict" }))} | ${pct(forcedRate)} | ${cons.allCorrect}/${cons.groups} |`);
}
const find = (name, dtype, shots) => cfgs.find((c) => c.name === name && c.dtype === dtype && c.shots === shots && !c.error);
const pair = (label, a, b) => {
  if (!a || !b) return;
  const byId = (c) => Object.fromEntries(c.records.map((r) => [r.id, r.correct]));
  const A = byId(a), B = byId(b), ids = Object.keys(A).filter((k) => k in B);
  const t = signTest(ids.map((k) => A[k]), ids.map((k) => B[k]));
  notes.push(`- ${label}: first-only correct ${t.onlyA}, second-only correct ${t.onlyB}, exact sign-test p = ${t.p.toFixed(3)}`);
};
for (const shots of [0, 3]) {
  pair(`Qwen3-0.6B fp32 vs q4f16 (${shots} shots)`, find("qwen3-0.6b", "fp32", shots), find("qwen3-0.6b", "q4f16", shots));
}
pair("Qwen3-0.6B q4f16: 0 shots vs 3 shots", find("qwen3-0.6b", "q4f16", 0), find("qwen3-0.6b", "q4f16", 3));
pair("Qwen3-1.7B vs Qwen3-0.6B (q4f16, 3 shots)", find("qwen3-1.7b", "q4f16", 3), find("qwen3-0.6b", "q4f16", 3));

const md = [
  "# Test-suite results (held out, pre-registered)",
  "",
  "160 cases = 40 requests x 4 wordings (10 requests per category). Primary scoring is lenient (fixed in PREREG.md before any run); strict is shown alongside.",
  "Intervals are 95% cluster-bootstrap intervals (resampling whole requests, not single wordings). `forced calls` = share of missing_arg + no_tool cases where the model called a tool anyway.",
  "`requests fully right` = requests where all 4 wordings were handled correctly.",
  "",
  "| model | precision | shots | parsable | clear | distractor | missing_arg | no_tool | overall (lenient) | overall (strict) | forced calls | requests fully right |",
  "|---|---|---|---|---|---|---|---|---|---|---|---|",
  ...rows,
  "",
  "## Paired comparisons (same cases, exact sign test; no multiple-comparison correction, treat as exploratory)",
  ...(notes.length ? notes : ["- none available"]),
].join("\n");
fs.writeFileSync(path.join(dir, "summary.md"), md + "\n");
console.log(md);
