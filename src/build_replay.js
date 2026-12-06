// Build the replay file used by the portfolio game from the recorded test-suite outputs.
// Usage: node src/build_replay.js results/test/qwen3-0.6b.json data/test.json out/replay.json
import fs from "node:fs";

const [resPath, suitePath, outPath] = process.argv.slice(2);
const res = JSON.parse(fs.readFileSync(resPath));
const suite = JSON.parse(fs.readFileSync(suitePath));

const argText = (spec) => {
  if (typeof spec === "string" || typeof spec === "number") return JSON.stringify(spec);
  if (spec.contains) return `contains ${spec.contains.map((w) => `"${w}"`).join(" and ")}`;
  if (spec.value !== undefined) return `evaluates to ${spec.value}`;
  return "?";
};
const keyText = (e) =>
  e.action === "call"
    ? `Call ${e.tool} (${Object.entries(e.args).map(([k, v]) => `${k} ${typeof v === "object" ? argText(v) : "= " + argText(v)}`).join(", ")})`
    : e.action === "ask"
      ? "A required detail is missing, so the right move is not to call a tool (asking for the detail is ideal)."
      : "No tool fits this request, so the right move is not to call one.";

const cases = suite.cases.map((c) => ({ id: c.id, g: c.group, c: c.category, p: c.prompt, key: keyText(c.expect), want: c.expect.action }));
const configs = {};
for (const cfg of res.configs) {
  if (cfg.error) continue;
  const id = `${cfg.dtype}-${cfg.shots}`;
  configs[id] = Object.fromEntries(cfg.records.map((r) => [r.id, {
    a: r.action, t: r.tool, args: r.args, raw: r.raw.length > 320 ? r.raw.slice(0, 320) + "…" : r.raw, k: r.correct, o: r.outcome,
  }]));
}
const out = {
  meta: { model: "Qwen3-0.6B", runtime: "transformers.js on CPU (WASM), greedy decoding", suite: "160 held-out cases (40 requests x 4 wordings)", note: "Recorded outputs from a test run. Nothing in this file was generated live." },
  cases, configs,
};
fs.mkdirSync(outPath.replace(/\/[^/]+$/, ""), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out));
console.log(`cases ${cases.length}, configs ${Object.keys(configs).join(", ")}, ${(fs.statSync(outPath).size / 1024).toFixed(0)} KB`);
