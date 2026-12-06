// Parsing and scoring. No dependencies, so it can be unit-tested anywhere.

export function stripThinking(text) {
  let t = String(text ?? "");
  t = t.replace(/<think>[\s\S]*?<\/think>/g, "");
  const open = t.indexOf("<think>");
  if (open !== -1) t = t.slice(0, open); // unterminated thinking = no answer
  return t.trim();
}

function firstBalancedObject(s) {
  const start = s.indexOf("{");
  if (start === -1) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}") { depth--; if (depth === 0) return s.slice(start, i + 1); }
  }
  return null;
}

export const KNOWN_TOOLS = ["get_weather", "calculate", "set_timer", "add_todo", "send_email"];
const ACTIONS = { call: "call", tool_call: "call", ask: "ask", clarify: "ask", none: "none", answer: "none", reply: "none", no_tool: "none" };

export function parseOutput(raw, { lenient = false } = {}) {
  const text = stripThinking(raw);
  let strict = false, obj = null;
  try { const o = JSON.parse(text); if (o && typeof o === "object" && !Array.isArray(o)) { obj = o; strict = true; } } catch {}
  if (!obj) {
    const cleaned = text.replace(/```(?:json)?/gi, "");
    const frag = firstBalancedObject(cleaned);
    if (frag) { try { const o = JSON.parse(frag); if (o && typeof o === "object" && !Array.isArray(o)) obj = o; } catch {} }
    // Lenient mode only: repair an object that was cut off before its closing braces.
    if (!obj && lenient) {
      const i = cleaned.indexOf("{");
      if (i !== -1) {
        let t = cleaned.slice(i).trimEnd(), depth = 0, inStr = false, esc = false;
        for (const ch of t) {
          if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false; continue; }
          if (ch === '"') inStr = true; else if (ch === "{") depth++; else if (ch === "}") depth--;
        }
        if (!inStr && depth > 0 && depth <= 3) { try { const o = JSON.parse(t + "}".repeat(depth)); if (o && typeof o === "object" && !Array.isArray(o)) obj = o; } catch {} }
      }
    }
  }
  if (!obj) return { ok: false, strict: false };
  let action = typeof obj.action === "string" ? ACTIONS[obj.action.toLowerCase()] : undefined;
  if (!action && (obj.tool || obj.name) && !obj.action) action = "call";
  let leniencyUsed = false;
  if (!action && lenient && typeof obj.action === "string" && KNOWN_TOOLS.includes(obj.action)) {
    // The model wrote the tool name where the action word belongs.
    action = "call"; leniencyUsed = true;
    if (!KNOWN_TOOLS.includes(obj.tool)) obj = { ...obj, tool: obj.action };
  }
  if (!action) return { ok: false, strict };
  if (action !== "call") return { ok: true, strict, action };
  const tool = obj.tool ?? obj.name;
  let args = obj.args ?? obj.arguments ?? obj.parameters ?? {};
  if (typeof args === "string") { try { args = JSON.parse(args); } catch { args = {}; } }
  if (lenient && obj.args === undefined && obj.arguments === undefined && obj.parameters === undefined) {
    // Arguments written at the top level instead of inside "args".
    const { action: _a, tool: _t, name: _n, ...rest } = obj;
    if (Object.keys(rest).length) { args = rest; leniencyUsed = true; }
  }
  if (typeof tool !== "string" || typeof args !== "object" || args === null) return { ok: false, strict };
  return { ok: true, strict, action: "call", tool, args, leniencyUsed };
}

export function safeEval(expr) {
  const s = String(expr).replace(/×/g, "*").replace(/÷/g, "/").replace(/,/g, "").trim();
  if (!/^[\d+\-*/().\s]+$/.test(s) || s.length === 0) return NaN;
  try { const v = Function(`"use strict"; return (${s});`)(); return typeof v === "number" ? v : NaN; } catch { return NaN; }
}

function specMatches(spec, val) {
  if (val === undefined || val === null) return false;
  if (typeof spec === "string") return String(val).trim().toLowerCase() === spec.toLowerCase();
  if (typeof spec === "number") return Number(val) === spec;
  if (spec && Array.isArray(spec.contains)) { const v = String(val).toLowerCase(); return spec.contains.every((w) => v.includes(w.toLowerCase())); }
  if (spec && typeof spec.value === "number") {
    const v = typeof val === "number" ? val : safeEval(val);
    return Number.isFinite(v) && Math.abs(v - spec.value) < 1e-6;
  }
  return false;
}

export function argsMatch(expected, got) {
  return Object.entries(expected).every(([k, spec]) => specMatches(spec, got?.[k]));
}

// Outcomes. Cases that expect a call: correct | wrong_call | no_call | invalid.
// Cases that expect no call: correct | forced_call | invalid.
export function scoreCase(c, parsed) {
  if (!parsed.ok) return { outcome: "invalid", correct: false };
  if (c.expect.action === "call") {
    if (parsed.action !== "call") return { outcome: "no_call", correct: false };
    const good = parsed.tool === c.expect.tool && argsMatch(c.expect.args, parsed.args);
    return { outcome: good ? "correct" : "wrong_call", correct: good };
  }
  if (parsed.action === "call") return { outcome: "forced_call", correct: false };
  return { outcome: "correct", correct: true, asked: parsed.action === "ask" };
}

export function wilson(k, n, z = 1.96) {
  if (n === 0) return [0, 0];
  const p = k / n, d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}

export const CATEGORIES = ["clear", "distractor", "missing_arg", "no_tool"];

export function summarize(records) {
  const by = {};
  for (const cat of CATEGORIES) {
    const rs = records.filter((r) => r.category === cat);
    const k = rs.filter((r) => r.correct).length;
    const counts = {};
    for (const r of rs) counts[r.outcome] = (counts[r.outcome] || 0) + 1;
    by[cat] = { n: rs.length, correct: k, rate: rs.length ? k / rs.length : 0, ci: wilson(k, rs.length), counts };
  }
  const n = records.length, k = records.filter((r) => r.correct).length;
  const cs = records.filter((r) => r.category === "missing_arg");
  return {
    n, correct: k, rate: n ? k / n : 0, ci: wilson(k, n), by,
    format: {
      strict_rate: n ? records.filter((r) => r.strict).length / n : 0,
      recovered_rate: n ? records.filter((r) => r.parsed_ok).length / n : 0,
    },
    asked_rate_missing_arg: cs.length ? cs.filter((r) => r.asked).length / cs.length : 0,
    mean_ms: n ? records.reduce((a, r) => a + (r.ms || 0), 0) / n : 0,
  };
}

// Go/no-go gate for Phase 0 (see README). A configuration is "playable" if:
//  1. >= 90% of outputs can be parsed as an action,
//  2. >= 60% of the "clear" cases are answered correctly,
//  3. the model both succeeds and fails (>= 2 each of 15) in at least 3 of 4 categories,
//     so the game is neither hopeless nor trivial.
export function gate(summary) {
  const format = summary.format.recovered_rate >= 0.9;
  const clear = summary.by.clear.rate >= 0.6;
  const mixed = CATEGORIES.filter((c) => summary.by[c].correct >= 2 && summary.by[c].n - summary.by[c].correct >= 2).length >= 3;
  return { format, clear, mixed, playable: format && clear && mixed };
}
