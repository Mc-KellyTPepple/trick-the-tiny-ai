// Screenshots the live portfolio so it can be reviewed. Only pages that never call the
// free Render servers are visited (demo pages are excluded on purpose: loading them can wake a server).
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = process.env.BASE || "https://mckelly-pepple.vercel.app";
const OUT = "site-shots";
const PAGES = [["home", "/"], ["game", "/trick-the-tiny-ai"], ["writeup", "/trick-the-tiny-ai/write-up"], ["reliability", "/reliability"],
  ["edgar", "/edgar-analyst"], ["rag-evalkit", "/rag-evalkit"], ["data-analyst", "/data-analyst"], ["model-lab", "/model-lab"],
  ["ask-your-files", "/ask-your-files"], ["doc-extract", "/doc-extract"], ["voice", "/voice-to-tasks"], ["pytorch-pets", "/pytorch-pets"],
  ["plant", "/plant-disease"], ["habit", "/habit-tracker"], ["animal", "/animal-classifier"]];
const blocked = new Set();
const VIEWS = [["desktop", { width: 1280, height: 900 }], ["mobile", { width: 390, height: 844 }]];
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const report = { base: BASE, at: new Date().toISOString(), pages: [] };
const browser = await chromium.launch();
for (const [vname, vp] of VIEWS) {
  for (const scheme of ["light", "dark"]) {
    if (vname === "mobile" && scheme === "dark") continue;
    if (vname === "desktop" && scheme === "dark") continue;
    const ctx = await browser.newContext({ viewport: vp, colorScheme: scheme, deviceScaleFactor: 1, reducedMotion: "reduce" });
    // Safety: only same-origin requests are allowed, so no free Render server (or any other host) is ever contacted.
    await ctx.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.origin === new URL(BASE).origin && !u.pathname.startsWith("/api/")) return route.continue();
      blocked.add(u.host + (u.pathname.startsWith("/api/") ? u.pathname : ""));
      return route.abort();
    });
    for (const [name, path] of PAGES) {
      const page = await ctx.newPage();
      const errors = [], failed = [];
      page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
      page.on("pageerror", (e) => errors.push("pageerror: " + String(e).slice(0, 300)));
      page.on("requestfailed", (r) => failed.push(r.url().slice(0, 200)));
      const resp = await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 60000 });
      await page.waitForTimeout(1500);
      // scroll through the page so scroll-reveal animations run before the screenshot
      await page.evaluate(async () => { const h = document.documentElement.scrollHeight; for (let y = 0; y < h; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); });
      await page.waitForTimeout(800);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const file = `${name}-${vname}-${scheme}.jpg`;
      await page.screenshot({ path: `${OUT}/${file}`, fullPage: true, type: "jpeg", quality: 72 });
      const entry = { page: path, view: vname, scheme, status: resp.status(), overflowPx: overflow, errors, failed, file };
      if (name === "game") {
        entry.gameStarted = await page.evaluate(() => !!document.querySelector("#tinyGame .tg-request"));
        if (entry.gameStarted) {
          await page.click(".tg-opt >> nth=0");
          await page.waitForSelector(".tg-result", { timeout: 5000 }).catch(() => {});
          await page.locator("#tinyGame").screenshot({ path: `${OUT}/game-after-guess-${vname}-${scheme}.jpg`, type: "jpeg", quality: 80 });
        }
      }
      if (name === "home") {
        entry.links = await page.$$eval("a[href^='/']", (as) => [...new Set(as.map((a) => a.getAttribute("href")))].slice(0, 60));
      }
      report.pages.push(entry);
      await page.close();
    }
    await ctx.close();
  }
}
// Separate check with normal motion: do the project cards become visible when a visitor scrolls to them?
report.blockedHosts = [...blocked];
report.reveal = [];
for (const [vname, vp] of VIEWS) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(BASE + "/", { waitUntil: "networkidle", timeout: 60000 });
  await page.evaluate(() => document.querySelector("#projects").scrollIntoView());
  await page.waitForTimeout(400);
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(1200);
  const info = await page.evaluate(() => {
    const cards = [...document.querySelectorAll(".pcCard")];
    const vis = cards.filter((c) => { const r = c.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
    return { total: cards.length, inView: vis.length, opacities: vis.map((c) => Number(getComputedStyle(c).opacity)) };
  });
  await page.screenshot({ path: `${OUT}/home-projects-scrolled-${vname}.jpg`, type: "jpeg", quality: 75 });
  report.reveal.push({ view: vname, ...info });
  await ctx.close();
}
console.log(JSON.stringify(report.reveal));
await browser.close();
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report.pages.map((p) => ({ p: p.page, v: p.view, s: p.status, o: p.overflowPx, e: p.errors.length, f: p.failed.length, g: p.gameStarted })), null, 0));
