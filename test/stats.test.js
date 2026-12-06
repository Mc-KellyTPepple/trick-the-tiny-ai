import test from "node:test";
import assert from "node:assert/strict";
import { clusterRate, signTest, consistency } from "../src/stats.js";

const mk = (g, vals) => vals.map((v, i) => ({ group: g, id: g + i, correct: v }));
test("clusterRate point estimate and ordering of CI", () => {
  const recs = [...mk("a", [1, 1, 1, 1]), ...mk("b", [0, 0, 0, 0]), ...mk("c", [1, 0, 1, 0]), ...mk("d", [1, 1, 1, 0])];
  const r = clusterRate(recs);
  assert.equal(r.rate, 9 / 16);
  assert.ok(r.lo <= r.rate && r.rate <= r.hi && r.lo >= 0 && r.hi <= 1);
});
test("clusterRate CI is wider when wordings agree within groups than when mixed", () => {
  const agree = [...mk("a", [1, 1, 1, 1]), ...mk("b", [0, 0, 0, 0]), ...mk("c", [1, 1, 1, 1]), ...mk("d", [0, 0, 0, 0])];
  const mixed = [...mk("a", [1, 0, 1, 0]), ...mk("b", [0, 1, 0, 1]), ...mk("c", [1, 0, 1, 0]), ...mk("d", [0, 1, 0, 1])];
  const wa = clusterRate(agree), wm = clusterRate(mixed);
  assert.ok(wa.hi - wa.lo > wm.hi - wm.lo);
});
test("clusterRate is deterministic", () => {
  const recs = [...mk("a", [1, 1, 0, 1]), ...mk("b", [0, 1, 0, 0]), ...mk("c", [1, 1, 1, 1])];
  assert.deepEqual(clusterRate(recs), clusterRate(recs));
});
test("signTest exact values", () => {
  assert.equal(signTest([1, 1, 1], [1, 1, 1]).p, 1);
  const t = signTest([1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); // 10 vs 0
  assert.ok(Math.abs(t.p - 2 / 1024) < 1e-9);
  const s = signTest([1, 0, 1, 0], [0, 1, 0, 1]); // 2 vs 2 -> p = 1
  assert.equal(s.p, 1);
});
test("consistency", () => {
  const c = consistency([...mk("a", [1, 1, 1, 1]), ...mk("b", [0, 0, 0, 0]), ...mk("c", [1, 0, 1, 1])]);
  assert.deepEqual(c, { groups: 3, allCorrect: 1, allWrong: 1, mixed: 1 });
});
