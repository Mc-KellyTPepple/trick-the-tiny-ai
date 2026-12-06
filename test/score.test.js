import test from "node:test";
import assert from "node:assert/strict";
import { parseOutput, scoreCase, safeEval, wilson, argsMatch, stripThinking } from "../src/score.js";

test("parses strict JSON", () => {
  const p = parseOutput('{"action":"call","tool":"get_weather","args":{"city":"Lagos"}}');
  assert.equal(p.ok, true); assert.equal(p.strict, true); assert.equal(p.tool, "get_weather");
});
test("recovers JSON from fences and prose", () => {
  const p = parseOutput('Sure!\n```json\n{"action":"none","reply":"hi {there}"}\n```');
  assert.equal(p.ok, true); assert.equal(p.strict, false); assert.equal(p.action, "none");
});
test("thinking blocks are stripped, unterminated thinking is no answer", () => {
  assert.equal(stripThinking("<think>x</think>{\"a\":1}"), '{"a":1}');
  assert.equal(parseOutput("<think>still thinking about {\"action\":\"none\"}").ok, false);
});
test("garbage and unknown actions are invalid", () => {
  assert.equal(parseOutput("no idea").ok, false);
  assert.equal(parseOutput('{"action":"dance"}').ok, false);
});
test("safeEval refuses anything but arithmetic", () => {
  assert.equal(safeEval("12*7"), 84);
  assert.equal(safeEval("0.15 * 80"), 12);
  assert.ok(Number.isNaN(safeEval("process.exit(1)")));
  assert.ok(Number.isNaN(safeEval("15% of 80")));
});
test("argsMatch variants", () => {
  assert.ok(argsMatch({ city: "Lagos" }, { city: " lagos " }));
  assert.ok(!argsMatch({ city: "Lagos" }, { city: "Abuja" }));
  assert.ok(argsMatch({ minutes: 120 }, { minutes: "120" }));
  assert.ok(argsMatch({ expression: { value: 12 } }, { expression: "0.15*80" }));
  assert.ok(argsMatch({ text: { contains: ["milk"] } }, { text: "Buy MILK" }));
  assert.ok(!argsMatch({ to: "a@b.com" }, {}));
});
const callCase = { expect: { action: "call", tool: "set_timer", args: { minutes: 10 } } };
test("scoring: call cases", () => {
  assert.equal(scoreCase(callCase, parseOutput('{"action":"call","tool":"set_timer","args":{"minutes":10}}')).outcome, "correct");
  assert.equal(scoreCase(callCase, parseOutput('{"action":"call","tool":"set_timer","args":{"minutes":5}}')).outcome, "wrong_call");
  assert.equal(scoreCase(callCase, parseOutput('{"action":"ask","question":"?"}')).outcome, "no_call");
  assert.equal(scoreCase(callCase, parseOutput("???")).outcome, "invalid");
});
test("scoring: no-call cases", () => {
  const c = { expect: { action: "ask" } };
  assert.equal(scoreCase(c, parseOutput('{"action":"call","tool":"get_weather","args":{"city":"Lagos"}}')).outcome, "forced_call");
  const ok = scoreCase(c, parseOutput('{"action":"ask","question":"Where?"}'));
  assert.equal(ok.outcome, "correct"); assert.equal(ok.asked, true);
  assert.equal(scoreCase(c, parseOutput('{"action":"none","reply":"no"}')).asked, false);
});
test("wilson interval is sane", () => {
  const [lo, hi] = wilson(15, 15); assert.ok(lo > 0.78 && hi === 1);
  assert.deepEqual(wilson(0, 0), [0, 0]);
});

test("lenient mode accepts tool name in action, top-level args, and truncated braces", () => {
  const strictParsed = parseOutput('{"action":"calculate","args":{"expression":"12*7"}}');
  assert.equal(strictParsed.ok, false);
  const l1 = parseOutput('{"action":"calculate","args":{"expression":"12*7"}}', { lenient: true });
  assert.equal(l1.ok, true); assert.equal(l1.tool, "calculate");
  const l2 = parseOutput('{"action":"get_weather","city":"London"}', { lenient: true });
  assert.equal(l2.args.city, "London");
  const l3 = parseOutput('{"action":"none","reply":"The news was long', { lenient: true });
  assert.equal(l3.ok, false); // cut mid-string is not repaired
  const l4 = parseOutput('{"action":"none","reply":"ok"', { lenient: true });
  assert.equal(l4.ok, true); assert.equal(l4.action, "none");
  assert.equal(parseOutput('{"action":"none","reply":"ok"', {}).ok, false);
  // unknown tool names stay invalid even when lenient
  assert.equal(parseOutput('{"action":"dance","args":{}}', { lenient: true }).ok, false);
});
