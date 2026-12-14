const { chromium } = require("playwright");
const fs = require("fs");
(async () => {
  const b = await chromium.launch();
  fs.mkdirSync("site-shots/nexora", { recursive: true });
  for (const [host, base] of [["gh", "https://mc-kellytpepple.github.io"], ["vc", "https://mckelly-pepple.vercel.app"]]) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const pg = await ctx.newPage();
    const errs = []; pg.on("pageerror", e => errs.push(String(e))); pg.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
    await pg.goto(base + "/", { waitUntil: "networkidle", timeout: 60000 });
    const card = pg.locator("article.pcCard", { hasText: "Nexora AI" });
    await card.scrollIntoViewIfNeeded(); await pg.waitForTimeout(1500);
    await card.screenshot({ path: `site-shots/nexora/card-${host}.png` });
    const href = await card.locator("a.pcCta").getAttribute("href");
    const exp = pg.locator("li", { hasText: "Full Stack Developer, ATOD-Tech" }).first();
    await exp.scrollIntoViewIfNeeded(); await pg.waitForTimeout(800);
    await exp.screenshot({ path: `site-shots/nexora/exp-${host}.png` });
    const link = await exp.locator("a.bgLink").getAttribute("href");
    const img = await card.locator("img").evaluate(i => ({ ok: i.complete && i.naturalWidth > 0, w: i.naturalWidth }));
    console.log(host, "card cta:", href, "| exp link:", link, "| thumb:", JSON.stringify(img), "| errors:", JSON.stringify(errs));
    await ctx.close();
  }
  await b.close();
})();
