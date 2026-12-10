// Motion + quality audit with animations ENABLED (no reduced-motion). Same-origin only. Does not click demos.
const { chromium } = require("playwright");
const fs = require("fs");
const BASE = process.env.BASE;
(async () => {
  const b = await chromium.launch();
  const xml = await (await fetch(BASE + "/sitemap.xml")).text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/^https?:\/\/[^/]+/, "")).map((p) => p || "/");
  const out = { pages: [], broken: [], motion: {} };
  fs.mkdirSync("site-shots/motion", { recursive: true });
  const seen = new Set();
  for (const view of [["desktop", { width: 1280, height: 800 }], ["mobile", { width: 390, height: 800 }]]) {
    const ctx = await b.newContext({ viewport: view[1], deviceScaleFactor: 1, isMobile: view[0] === "mobile", reducedMotion: "no-preference" });
    for (const path of urls) {
      const page = await ctx.newPage();
      const errs = [];
      page.on("pageerror", (e) => errs.push("pageerror: " + e.message));
      page.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text().slice(0, 160)); });
      page.on("requestfailed", (r) => { if (r.url().startsWith(BASE)) errs.push("failed: " + r.url().replace(BASE, "")); });
      const resp = await page.goto(BASE + path, { waitUntil: "load", timeout: 60000 });
      await page.waitForTimeout(800);
      // scroll slowly so scroll-driven and observer animations run
      const H = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < H; y += 350) { await page.evaluate((y) => window.scrollTo(0, y), y); await page.waitForTimeout(60); }
      await page.waitForTimeout(400);
      const info = await page.evaluate(() => {
        const q = (s) => document.querySelector(s);
        const imgs = [...document.images];
        const hiddenEls = [...document.querySelectorAll("main *")].filter((e) => { const cs = getComputedStyle(e); return cs.opacity === "0" && cs.visibility !== "hidden" && e.getBoundingClientRect().height > 20 && !e.closest("[hidden],details:not([open])") && !e.closest(".srOnly"); }); const hidden = hiddenEls.length; window.__h = hiddenEls.map((e) => e.tagName + "." + String(e.className).slice(0, 60) + " | " + (e.textContent || "").trim().slice(0, 50));
        const anims = document.getAnimations();
        return {
          title: document.title, desc: q('meta[name=description]')?.content?.length || 0, h1: document.querySelectorAll("h1").length, lang: document.documentElement.lang,
          og: !!q('meta[property="og:image"]'), canonical: !!q('link[rel=canonical]'), icon: !!q('link[rel~=icon]'),
          imgsBroken: imgs.filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src.slice(-50)), imgsNoAlt: imgs.filter((i) => !i.hasAttribute("alt")).length,
          invisibleAfterScroll: hidden, hiddenWho: window.__h, animations: anims.length, animNames: [...new Set(anims.map((a) => a.animationName || a.constructor.name))].slice(0, 6),
          links: [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")).filter((h) => h.startsWith("/") && !h.startsWith("//")).map((h) => h.split("#")[0] || "/"),
        };
      });
      out.pages.push({ path, view: view[0], status: resp.status(), errs, ...info, links: undefined });
      info.links.forEach((l) => seen.add(l));
      if (path === "/" ) await page.screenshot({ path: `site-shots/motion/home-${view[0]}-end.png`, fullPage: false });
      if (path === "/" && view[0] === "desktop") {
        // motion proof: sample first project card opacity/transform before and after entering the viewport
        await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300);
        const sel = ".projectCard, [class*=pcard], article";
        const rec = [];
        for (const y of [0, 600, 1200, 1800, 2400, 3000]) { await page.evaluate((y) => window.scrollTo(0, y), y); await page.waitForTimeout(500); rec.push(await page.evaluate(([s]) => [...document.querySelectorAll(s)].slice(0, 6).map((e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { inView: r.top < innerHeight && r.bottom > 0, op: +(+cs.opacity).toFixed(2), tf: cs.transform === "none" ? "none" : "moved" }; }), [sel])); }
        out.motion.cardsByScroll = rec;
        await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(500);
        await page.screenshot({ path: "site-shots/motion/home-desktop-top.png" });
        await page.evaluate(() => window.scrollTo(0, 1400)); await page.waitForTimeout(900);
        await page.screenshot({ path: "site-shots/motion/home-desktop-mid.png" });
      }
      await page.close();
    }
    await ctx.close();
  }
  for (const l of [...seen]) { const r = await fetch(BASE + l, { redirect: "manual" }); if (r.status >= 400) out.broken.push([l, r.status]); }
  fs.writeFileSync("site-shots/motion/audit.json", JSON.stringify(out, null, 1));
  console.log(JSON.stringify({ pages: out.pages.length, broken: out.broken, motion: out.motion }, null, 0));
  for (const p of out.pages) { const bad = p.errs.length || p.imgsBroken.length || p.imgsNoAlt || p.h1 !== 1 || !p.desc || !p.og || !p.canonical || !p.icon || p.invisibleAfterScroll || p.status !== 200 || !p.lang; if (bad) console.log("ISSUE", JSON.stringify({ path: p.path, view: p.view, status: p.status, errs: p.errs, imgsBroken: p.imgsBroken, imgsNoAlt: p.imgsNoAlt, h1: p.h1, desc: p.desc, og: p.og, canonical: p.canonical, icon: p.icon, lang: p.lang, invisible: p.invisibleAfterScroll, who: p.hiddenWho })); }
  console.log("ANIM", JSON.stringify(out.pages.filter((p) => p.view === "desktop").map((p) => [p.path, p.animations, p.animNames])));
  await b.close();
})();
