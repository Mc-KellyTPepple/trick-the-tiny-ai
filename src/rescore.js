// Re-score stored raw outputs with the lenient parser (no model re-run).
// Usage: node src/rescore.js results results/lenient
import fs from "node:fs";
import path from "node:path";
import { parseOutput, scoreCase, summarize, gate } from "./score.js";

const [inDir = "results", outDir = "results/lenient"] = process.argv.slice(2);
const cases = Object.fromEntries(JSON.parse(fs.readFileSync(new URL("../data/cases.json", import.meta.url))).cases.map((c) => [c.id, c]));
fs.mkdirSync(outDir, { recursive: true });
for (const f of fs.readdirSync(inDir).filter((f) => f.endsWith(".json"))) {
  const r = JSON.parse(fs.readFileSync(path.join(inDir, f)));
  r.meta.scoring = "lenient (tool name in action, top-level args, missing closing braces) - added after seeing outputs";
  for (const c of r.configs) {
    if (c.error) continue;
    c.records = c.records.map((x) => {
      const parsed = parseOutput(x.raw, { lenient: true });
      return { ...x, parsed_ok: !!parsed.ok, action: parsed.action ?? null, tool: parsed.tool ?? null, args: parsed.args ?? null, ...scoreCase(cases[x.id], parsed) };
    });
    c.summary = summarize(c.records);
    c.gate = gate(c.summary);
  }
  fs.writeFileSync(path.join(outDir, f), JSON.stringify(r, null, 1));
}
