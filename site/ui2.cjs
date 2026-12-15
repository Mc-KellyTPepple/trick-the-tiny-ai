const { chromium } = require("playwright");
const fs = require("fs"); fs.mkdirSync("ui-shots", { recursive: true });
const H = "https://mc-kellytpepple.github.io";
(async () => {
  const b = await chromium.launch();
  for (const [name, path, act] of [
    ["analyst", "/data-analyst", async p => { await p.locator(".eaChip").first().click(); await p.getByRole("button", { name: "Ask", exact: true }).click(); }],
    ["doc", "/doc-extract", async p => { await p.locator(".eaChip").first().click(); }],
    ["voice", "/voice-to-tasks", async p => { await p.locator("summary").first().click().catch(()=>{}); await p.locator("#vt-text").fill("Remind me to call Sam at 5pm tomorrow, it's urgent, and send the invoice by Friday."); await p.getByRole("button", { name: "Make tasks from text" }).click(); }],
    ["modellab", "/model-lab", async p => { await p.locator(".mlSample", { hasText: "Wine cultivar" }).click(); }],
  ]) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const p = await ctx.newPage(); p.setDefaultTimeout(60000);
    const log = [];
    p.on("request", r => { if (/onrender|\/api\//.test(r.url())) log.push("REQ " + r.method() + " " + r.url().slice(0, 80)); });
    p.on("response", r => { if (/onrender|\/api\//.test(r.url())) log.push("RES " + r.status() + " " + r.url().slice(0, 80)); });
    p.on("requestfailed", r => log.push("FAILED " + r.url().slice(0, 80) + " " + (r.failure() || {}).errorText));
    p.on("console", m => { if (m.type() === "error") log.push("CONSOLE " + m.text().slice(0, 200)); });
    p.on("pageerror", e => log.push("PAGEERR " + e.message.slice(0, 200)));
    await p.goto(H + path, { waitUntil: "load" });
    await p.waitForTimeout(8000);
    log.push("--- before action; status text: " + (await p.locator("body").innerText()).replace(/\s+/g, " ").match(/(Waking|awake|ready|Online|Offline|checking)[^.]{0,80}/i));
    try { await act(p); } catch (e) { log.push("ACTION EXC " + e.message.split("\n")[0]); }
    await p.waitForTimeout(40000);
    log.push("--- after action: " + (await p.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 100000).match(/(Could not|Something went|error|wrong|SELECT|24\.52|Sam|accuracy)[^.]{0,100}/gi));
    console.log("##### " + name + "\n" + log.join("\n"));
    await p.screenshot({ path: "ui-shots/" + name + "2.png", fullPage: true }).catch(() => {});
    await ctx.close();
  }
  await b.close();
})();
