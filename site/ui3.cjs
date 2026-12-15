const { chromium } = require("playwright");
const fs = require("fs"); fs.mkdirSync("ui-shots", { recursive: true });
const H = "https://mc-kellytpepple.github.io";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
const out = (ok, n, d) => console.log((ok ? "PASS" : "FAIL") + " | " + n + " | " + String(d).replace(/\s+/g, " ").slice(0, 300));
(async () => {
  const b = await chromium.launch({ args: ["--disable-blink-features=AutomationControlled"] });
  async function run(name, path, fn) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, userAgent: UA });
    await ctx.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
    const p = await ctx.newPage(); p.setDefaultTimeout(150000); const errs = [];
    p.on("console", m => { if (m.type() === "error") errs.push(m.text().slice(0, 120)); });
    p.on("pageerror", e => errs.push("pageerror " + e.message.slice(0, 120)));
    try { await p.goto(H + path, { waitUntil: "load" }); const r = await fn(p); out(r.ok, name, r.d + (errs.length ? " | console: " + errs.slice(0, 3).join(" ; ") : "")); }
    catch (e) { out(false, name, "EXC " + e.message.split("\n")[0]); }
    await p.screenshot({ path: "ui-shots/" + name + "3.png", fullPage: true }).catch(() => {}); await ctx.close();
  }
  const has = (p, re, t = 150000) => p.waitForFunction(r => new RegExp(r, "i").test(document.body.innerText), re, { timeout: t }).then(() => true).catch(() => false);
  for (const [n, path] of [["analyst", "/data-analyst"], ["doc-extract", "/doc-extract"], ["voice", "/voice-to-tasks"], ["model-lab", "/model-lab"], ["edgar", "/edgar-analyst"]])
    await run(n + "-status", path, async p => { const t0 = Date.now(); const ok = await has(p, "Server is online"); return { ok, d: ok ? "online after " + Math.round((Date.now() - t0) / 1000) + "s" : "status never reached online" }; });
  await run("model-lab-flow", "/model-lab", async p => {
    await has(p, "Server is online");
    await p.locator(".mlSample", { hasText: "Wine cultivar" }).click();
    await p.getByRole("button", { name: "Train and test models" }).click();
    const ok = await has(p, "Best model", 200000);
    let pred = "no predict form";
    if (ok) { const bt = p.getByRole("button", { name: /^Predict / }); if (await bt.count()) { await bt.click(); pred = (await has(p, "(probab|confidence|candidates|Prediction)", 60000)) ? "prediction shown" : "predict gave nothing"; } }
    return { ok: ok && /shown/.test(pred), d: (ok ? "trained, results shown; " : "no results; ") + pred };
  });
  await run("doc-extract-upload", "/doc-extract", async p => {
    await has(p, "Server is online");
    await p.locator("input[type=file]").first().setInputFiles("site/doc-extract/sample-market.jpg");
    const ok = await has(p, "24\\.76", 240000); return { ok, d: ok ? "uploaded market receipt read (24.76)" : "no result" };
  });
  await b.close();
})();
