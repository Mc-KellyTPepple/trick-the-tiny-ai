const { chromium } = require("playwright");
const fs = require("fs");
(async () => {
  const b = await chromium.launch();
  const out = [];
  fs.mkdirSync("site-shots/nexora", { recursive: true });
  for (const [name, vp] of [["desk", { width: 1440, height: 900 }], ["mob", { width: 390, height: 844 }]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1 });
    const pg = await ctx.newPage();
    await pg.goto("https://nexorabusinessai.com/home", { waitUntil: "networkidle", timeout: 60000 }).catch(e => out.push("goto: " + e.message));
    await pg.waitForTimeout(3000);
    await pg.screenshot({ path: `site-shots/nexora/home-${name}.png`, fullPage: name === "desk" });
    if (name === "desk") {
      out.push("TITLE: " + await pg.title());
      out.push("URL: " + pg.url());
      out.push("TEXT:\n" + (await pg.evaluate(() => document.body.innerText)).slice(0, 6000));
      out.push("LINKS:\n" + (await pg.$$eval("a", as => as.map(a => a.innerText.trim().slice(0, 40) + " -> " + a.href).slice(0, 40))).join("\n"));
    }
    await ctx.close();
  }
  fs.writeFileSync("site-shots/nexora/report.txt", out.join("\n"));
  console.log(out.join("\n"));
  await b.close();
})();
