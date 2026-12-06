// Statistics for the grouped test suite. Dependency-free.

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Share of records with correct=true, with a 95% CI from resampling whole
// groups (the 4 wordings of one request are not independent observations).
export function clusterRate(records, { B = 2000, seed = 12345, key = "correct" } = {}) {
  const groups = new Map();
  for (const r of records) { if (!groups.has(r.group)) groups.set(r.group, []); groups.get(r.group).push(r); }
  const g = [...groups.values()];
  const n = records.length;
  const rate = n ? records.filter((r) => r[key]).length / n : 0;
  if (g.length < 2) return { rate, lo: rate, hi: rate, n };
  const rnd = mulberry32(seed), est = [];
  for (let b = 0; b < B; b++) {
    let k = 0, m = 0;
    for (let i = 0; i < g.length; i++) { const grp = g[Math.floor(rnd() * g.length)]; m += grp.length; for (const r of grp) if (r[key]) k++; }
    est.push(k / m);
  }
  est.sort((a, b) => a - b);
  return { rate, lo: est[Math.floor(0.025 * B)], hi: est[Math.ceil(0.975 * B) - 1], n };
}

// Exact two-sided sign test on paired boolean outcomes (same cases, two configs).
export function signTest(a, b) {
  let onlyA = 0, onlyB = 0;
  for (let i = 0; i < a.length; i++) { if (a[i] && !b[i]) onlyA++; else if (!a[i] && b[i]) onlyB++; }
  const n = onlyA + onlyB;
  if (n === 0) return { onlyA, onlyB, p: 1 };
  const k = Math.min(onlyA, onlyB);
  let logC = 0, cum = 0; // sum_{i<=k} C(n,i) / 2^n computed with logs
  const lf = [0]; for (let i = 1; i <= n; i++) lf[i] = lf[i - 1] + Math.log(i);
  for (let i = 0; i <= k; i++) { logC = lf[n] - lf[i] - lf[n - i] - n * Math.log(2); cum += Math.exp(logC); }
  return { onlyA, onlyB, p: Math.min(1, 2 * cum) };
}

// How stable is behaviour across the wordings of one request?
export function consistency(records, key = "correct") {
  const groups = new Map();
  for (const r of records) { if (!groups.has(r.group)) groups.set(r.group, []); groups.get(r.group).push(!!r[key]); }
  const arr = [...groups.values()];
  const all = arr.filter((x) => x.every(Boolean)).length;
  const none = arr.filter((x) => x.every((v) => !v)).length;
  return { groups: arr.length, allCorrect: all, allWrong: none, mixed: arr.length - all - none };
}
