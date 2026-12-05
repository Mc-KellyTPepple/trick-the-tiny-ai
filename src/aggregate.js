// Combine results/*.json into results/summary.md and print the go/no-go verdict.
import fs from "node:fs";
import path from "node:path";
import { CATEGORIES, wilson } from "./score.js";

const dir = process.argv[2] || "results";
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "summary.json");
const pct = (x) => `${Math.round(x * 100)}%`;
const rows = [];
let anyPlayable = false;
for (const f of files) {
  const r = JSON.parse(fs.readFileSync(path.join(dir, f)));
  for (const c of r.configs) {
    if (c.error) { rows.push(`| ${r.meta.name} | ${c.dtype} | - | load failed: ${c.error.slice(0, 80).replace(/\|/g, "/")} |||||||`); continue; }
    const s = c.summary, b = s.by;
    anyPlayable ||= c.gate.playable;
    const cell = (k) => `${pct(b[k].rate)} (${b[k].correct}/${b[k].n})`;
    rows.push(`| ${r.meta.name} | ${c.dtype} | ${c.shots} | ${pct(s.format.recovered_rate)} / ${pct(s.format.strict_rate)} | ${cell("clear")} | ${cell("distractor")} | ${cell("missing_arg")} | ${cell("no_tool")} | ${pct(s.rate)} [${pct(s.ci[0])}-${pct(s.ci[1])}] | ${Math.round(s.mean_ms)} | ${c.gate.playable ? "yes" : "no"} |`);
  }
}
const md = [
  "# Phase 0 results",
  "",
  "60 cases (15 per category), greedy decoding, CPU/WASM via transformers.js. `clear` and `distractor` should produce the right call; `missing_arg` and `no_tool` should NOT produce a tool call.",
  "",
  "| model | dtype | shots | format ok (recovered / strict) | clear | distractor | missing_arg | no_tool | overall [95% CI] | ms/case | playable |",
  "|---|---|---|---|---|---|---|---|---|---|---|",
  ...rows,
  "",
  `Gate: ${anyPlayable ? "GO - at least one configuration is playable" : "NO-GO - no configuration is playable"}`,
  "",
  "Playable = >=90% parsable outputs AND >=60% on `clear` AND both successes and failures (>=2 each) in at least 3 of 4 categories.",
].join("\n");
fs.writeFileSync(path.join(dir, "summary.md"), md + "\n");
console.log(md);
