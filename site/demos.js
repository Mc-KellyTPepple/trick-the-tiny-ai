// One deliberate visit per demo: wake the server, run a built-in sample, photograph the result.
import { chromium } from "playwright";
import fs from "node:fs";
const BASE = process.env.BASE || "https://mckelly-pepple.vercel.app";
const OUT = "site-shots/demos";
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const log = [];
const browser = await chromium.launch();

async function demo(name, path, steps) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2,
    userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36" });
  // The site only wakes a server for a real, visible visitor. This is a deliberate one-off visit by the site owner's request.
  await ctx.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  const t0 = Date.now(); let ok = true, note = "";
  try {
    await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.locator("text=/Waking the server up/i").first().waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
    await page.locator("text=/Waking the server up/i").first().waitFor({ state: "hidden", timeout: 240000 });
    await page.addStyleTag({ content: ".siteHeader{position:static !important}" });
    await page.waitForTimeout(800);
    await steps(page);
  } catch (e) { ok = false; note = String(e).slice(0, 300); }
  await page.waitForTimeout(1500);
  const sec = page.locator("#try");
  const target = (await sec.count()) ? sec : page.locator("main");
  await target.first().screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 86 }).catch(() => {});
  log.push({ name, ok, note, seconds: Math.round((Date.now() - t0) / 1000), errors });
  await ctx.close();
}
async function busyDone(page, label, appear = 15000, gone = 120000) {
  await page.getByRole("button", { name: label }).waitFor({ state: "visible", timeout: appear }).catch(() => {});
  await page.getByRole("button", { name: label }).waitFor({ state: "hidden", timeout: gone }).catch(() => {});
}

await demo("edgar", "/edgar-analyst", async (p) => {
  await p.locator(".eaChip").first().click();
  await p.getByRole("button", { name: "Ask", exact: true }).click();
  await busyDone(p, "Working…");
});
await demo("data-analyst", "/data-analyst", async (p) => {
  await p.locator(".eaChip").nth(1).click();
  await p.getByRole("button", { name: "Ask", exact: true }).click();
  await busyDone(p, "Working…");
});
await demo("model-lab", "/model-lab", async (p) => {
  await p.locator(".mlSample").nth(1).waitFor({ timeout: 120000 });
  await p.locator(".mlSample").nth(1).click();
  await p.getByRole("button", { name: "Train and test models" }).waitFor({ timeout: 60000 });
  await p.getByRole("button", { name: "Train and test models" }).click();
  await p.locator("[role=tab]").first().waitFor({ timeout: 240000 });
});
await demo("doc-extract", "/doc-extract", async (p) => {
  await p.locator(".eaChip").nth(2).click();
  await p.getByText(/Download JSON/).first().waitFor({ timeout: 150000 });
});
await demo("voice", "/voice-to-tasks", async (p) => {
  await p.locator(".vtMode").nth(1).click();
  await p.locator("summary").first().click();
  await p.getByRole("button", { name: /Product sync/ }).click();
  await p.getByRole("button", { name: "Make tasks from text" }).click();
  await p.getByRole("button", { name: /Copy list/ }).waitFor({ timeout: 120000 });
});
await browser.close();
fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1));
console.log(JSON.stringify(log));
