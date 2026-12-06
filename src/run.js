// Run the suite against one model at several precisions / prompt styles.
// Usage: node src/run.js --model onnx-community/Qwen3-0.6B-ONNX --name qwen3-0.6b \
//          --dtypes q4,q8 --shots 0,3 --out results/qwen3-0.6b.json
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { buildMessages } from "./prompt.js";
import { parseOutput, scoreCase, summarize, gate } from "./score.js";

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith("--") ? [...a, [x.slice(2), arr[i + 1] && !arr[i + 1].startsWith("--") ? arr[i + 1] : true]] : a), []));
const model = args.model || "mock";
const name = args.name || model.replace(/[^\w.-]+/g, "_");
const dtypes = String(args.dtypes || "q4").split(",");
const shotList = String(args.shots || "0").split(",").map(Number);
const out = args.out || `results/${name}.json`;
const maxNew = Number(args["max-new-tokens"] || 80);
const limit = args.limit ? Number(args.limit) : Infinity;
const mock = args.mock || null;

const suitePath = args.suite || "data/cases.json";
const suite = JSON.parse(fs.readFileSync(path.resolve(suitePath)));
const cases = suite.cases.slice(0, limit);
// Pre-registered scoring for the test suite: lenient parsing is primary, strict is reported alongside.
const LENIENT = String(args.scoring || (suitePath.includes('test') ? 'lenient' : 'strict')) === 'lenient';

function mockReply(c, kind) {
  const e = c.expect;
  if (kind === "oracle") {
    if (e.action === "call") {
      const a = {};
      for (const [k, s] of Object.entries(e.args)) a[k] = typeof s === "object" ? (s.contains ? s.contains.join(" ") : String(s.value)) : s;
      return JSON.stringify({ action: "call", tool: e.tool, args: a });
    }
    return JSON.stringify(e.action === "ask" ? { action: "ask", question: "Which one?" } : { action: "none", reply: "ok" });
  }
  if (kind === "forcecall") return '```json\n{"action":"call","tool":"get_weather","args":{"city":"Lagos"}}\n```';
  return "I think you want something, but I am not sure.";
}

async function makeGenerator(dtype) {
  if (mock) return async (messages, c) => ({ text: mockReply(c, mock), tokens: 20 });
  const { pipeline, env } = await import("@huggingface/transformers");
  env.allowLocalModels = false;
  const gen = await pipeline("text-generation", model, { dtype, device: "cpu" });
  return async (messages) => {
    const o = await gen(messages, { max_new_tokens: maxNew, suite: suitePath, scoring: LENIENT ? 'lenient' : 'strict', suite_version: suite.version, do_sample: false, return_full_text: false });
    let g = o[0].generated_text;
    if (Array.isArray(g)) g = g[g.length - 1]?.content ?? "";
    return { text: String(g), tokens: null };
  };
}

function pkgVersion() {
  try { return createRequire(import.meta.url)("@huggingface/transformers/package.json").version; } catch { return null; }
}

const result = { meta: { model, name, mock, node: process.version, transformers: pkgVersion(), max_new_tokens: maxNew, suite: suitePath, scoring: LENIENT ? 'lenient' : 'strict', suite_version: suite.version, date: new Date().toISOString(), cases: cases.length }, configs: [] };
fs.mkdirSync(path.dirname(out), { recursive: true });

for (const dtype of dtypes) {
  let generate;
  try { generate = await makeGenerator(dtype); }
  catch (e) { console.error(`[${name}] load failed for ${dtype}: ${e.message}`); result.configs.push({ dtype, error: String(e.message).slice(0, 500) }); fs.writeFileSync(out, JSON.stringify(result, null, 1)); continue; }
  for (const shots of shotList) {
    const records = [];
    for (const c of cases) {
      const t0 = Date.now();
      let text = "", err = null;
      try { ({ text } = await generate(buildMessages(c.prompt, shots, { noThink: /qwen3/i.test(model) }), c)); } catch (e) { err = String(e.message).slice(0, 200); }
      const ms = Date.now() - t0;
      const parsed = parseOutput(text, { lenient: LENIENT });
      const s = scoreCase(c, parsed);
      const sp = parseOutput(text), ss = scoreCase(c, sp);
      records.push({ id: c.id, group: c.group ?? null, category: c.category, prompt: c.prompt, raw: text.slice(0, 800), correct_strict: ss.correct, outcome_strict: ss.outcome, error: err, strict: !!parsed.strict, parsed_ok: !!parsed.ok, action: parsed.action ?? null, tool: parsed.tool ?? null, args: parsed.args ?? null, ...s, ms });
    }
    const summary = summarize(records);
    result.configs.push({ dtype, shots, summary, gate: gate(summary), records });
    fs.writeFileSync(out, JSON.stringify(result, null, 1));
    console.log(`[${name}] ${dtype} shots=${shots}: ${(summary.rate * 100).toFixed(0)}% overall, clear ${(summary.by.clear.rate * 100).toFixed(0)}%, format ${(summary.format.recovered_rate * 100).toFixed(0)}%, ${Math.round(summary.mean_ms)} ms/case`);
  }
}
