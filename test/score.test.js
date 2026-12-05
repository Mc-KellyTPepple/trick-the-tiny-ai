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
