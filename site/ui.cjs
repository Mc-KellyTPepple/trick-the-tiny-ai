const { chromium } = require("playwright");
const fs = require("fs");
const H = process.env.HOST || "https://mc-kellytpepple.github.io";
fs.mkdirSync("ui-shots", { recursive: true });
const out = (ok, name, d) => console.log((ok ? "PASS" : "FAIL") + " | " + name + " | " + (d || "").toString().replace(/\s+/g, " ").slice(0, 300));
(async () => {
  const b = await chromium.launch();
  async function run(name, path, fn, w = 390000) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage(); const errs = [];
    p.on("pageerror", e => errs.push("pageerror " + e.message));
    p.on("console", m => { if (m.type() === "error") errs.push(m.text().slice(0, 140)); });
    p.setDefaultTimeout(w);
    try { await p.goto(H + path, { waitUntil: "domcontentloaded" }); const r = await fn(p); out(r.ok, name, r.d + (errs.length ? " | console: " + errs.slice(0, 3).join(" ; ") : "")); }
    catch (e) { out(false, name, "EXC " + e.message.split("\n")[0]); }
    await p.screenshot({ path: "ui-shots/" + name.replace(/\W+/g, "_") + ".png", fullPage: false }).catch(() => {});
    await ctx.close();
  }
  const bodyHas = (p, re, t = 200000) => p.waitForFunction(r => new RegExp(r, "i").test(document.body.innerText), re, { timeout: t }).then(() => true).catch(() => false);
  await run("edgar-ask", "/edgar-analyst", async p => {
    await p.locator(".eaChip").first().click();
    await p.getByRole("button", { name: "Ask", exact: true }).click();
    const ok = await bodyHas(p, "48\\.8"); return { ok, d: ok ? "answer 48.8x% shown" : "no answer shown" };
  });
  await run("analyst-ask", "/data-analyst", async p => {
    await p.locator(".eaChip").first().click();
    await p.getByRole("button", { name: "Ask", exact: true }).click();
    const ok = await bodyHas(p, "SELECT"); return { ok, d: ok ? "SQL and result shown" : "no result" };
  });
  await run("doc-extract-sample", "/doc-extract", async p => {
    await p.locator(".eaChip").first().click();
    const ok = await bodyHas(p, "24\\.52", 240000); return { ok, d: ok ? "cafe receipt total 24.52 read" : "no result" };
  });
  await run("voice-text", "/voice-to-tasks", async p => {
    await p.locator("summary").first().click().catch(() => {});
    const ta = p.locator("#vt-text"); await ta.waitFor({ state: "visible" });
    await ta.fill("Remind me to call Sam at 5pm tomorrow, it's urgent, and send the invoice by Friday.");
    await p.getByRole("button", { name: "Make tasks from text" }).click();
    const ok = await bodyHas(p, "Sam", 120000) && await p.locator("input.vtEdit").count() > 0; return { ok, d: ok ? (await p.locator("input.vtEdit").count()) + " task rows" : "no tasks" };
  });
  await run("model-lab-train", "/model-lab", async p => {
    await p.locator(".mlSample", { hasText: "Wine cultivar" }).click();
    await p.getByRole("button", { name: "Train and test models" }).click();
    const ok = await bodyHas(p, "(accuracy|best model|cross-valid)", 200000); return { ok, d: ok ? "results shown" : "no results" };
  });
  // Gradio image apps, opened directly like the embedded frame does
  for (const [n, url, img] of [["plant-gradio", "https://plant-disease-diagnosis-alvy.onrender.com/", "leaf.jpg"], ["animal-gradio", "https://my-first-ai-image-classifier.onrender.com/", "catdog.jpg"]]) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 1000 } }); const p = await ctx.newPage(); p.setDefaultTimeout(200000);
    try {
      await p.goto(url, { waitUntil: "domcontentloaded" });
      await p.locator("input[type=file]").first().setInputFiles("site/ui-samples/" + img);
      await p.waitForTimeout(2500);
      const btn = p.getByRole("button", { name: /submit|classify|predict|diagnos/i }).first();
      if (await btn.count()) await btn.click();
      await p.waitForTimeout(25000);
      const txt = (await p.locator("body").innerText()).replace(/\s+/g, " ");
      const i = txt.search(/%/); out(i > -1, n, i > -1 ? txt.slice(Math.max(0, i - 120), i + 120) : "no percentage in output: " + txt.slice(0, 250));
    } catch (e) { out(false, n, "EXC " + e.message.split("\n")[0]); }
    await p.screenshot({ path: "ui-shots/" + n + ".png" }).catch(() => {}); await ctx.close();
  }
  await b.close();
})();
