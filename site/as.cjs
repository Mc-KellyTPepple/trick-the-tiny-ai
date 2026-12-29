const { chromium } = require("playwright");
const fs = require("fs"); fs.mkdirSync("ui-shots", { recursive: true });
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
const say = (ok, n, d) => console.log((ok ? "PASS" : "INFO") + " | " + n + " | " + String(d).replace(/\s+/g, " ").slice(0, 400));
(async () => {
  const b = await chromium.launch({ args: ["--disable-blink-features=AutomationControlled"] });
  for (const [tag, base] of [["github", "https://mc-kellytpepple.github.io"], ["vercel", "https://mckelly-pepple.vercel.app"]]) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 1000 }, userAgent: UA });
    await ctx.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
    const p = await ctx.newPage(); p.setDefaultTimeout(60000);
    const logs = [], reqs = [];
    p.on("console", m => logs.push(m.type() + ": " + m.text().slice(0, 200)));
    p.on("pageerror", e => logs.push("pageerror: " + e.message.slice(0, 200)));
    p.on("request", r => { const u = r.url(); if (/tensorpass|api\/mcp|jsdelivr/.test(u)) reqs.push(r.method() + " " + u.slice(0, 110)); });
    p.on("response", r => { const u = r.url(); if (/api\/mcp/.test(u)) reqs.push("  -> " + r.status() + " " + u.slice(0, 90)); });
    await p.goto(base + "/ask-my-work", { waitUntil: "load" });
    await p.waitForTimeout(8000);
    const info = await p.evaluate(() => {
      const s = [...document.scripts].find(x => /aiconnect-elements/.test(x.src));
      const el = document.querySelector("aiconnect-chat");
      return {
        defined: !!customElements.get("aiconnect-chat"),
        scriptTag: !!s, siteKeyAttr: s ? (s.getAttribute("data-site-key") || "").slice(0, 8) + "..." : "none",
        hasShadow: !!(el && el.shadowRoot), elemH: el ? Math.round(el.getBoundingClientRect().height) : 0,
        text: el ? (el.shadowRoot ? el.shadowRoot.textContent : el.textContent).replace(/\s+/g, " ").slice(0, 300) : "no element",
      };
    });
    say(info.defined, tag + " element defined", JSON.stringify(info));
    // try to ask a question
    const box = p.locator("aiconnect-chat textarea, aiconnect-chat input[type=text], aiconnect-chat [contenteditable=true]").first();
    if (await box.count()) {
      await box.fill("Which of your projects is about evaluating RAG systems?");
      await p.keyboard.press("Enter");
      await p.waitForTimeout(15000);
      const after = await p.evaluate(() => { const el = document.querySelector("aiconnect-chat"); return (el.shadowRoot ? el.shadowRoot.textContent : el.textContent).replace(/\s+/g, " ").slice(0, 500); });
      say(true, tag + " after asking", after);
    } else say(false, tag + " input box", "no input found");
    say(true, tag + " network", reqs.slice(0, 14).join(" ; "));
    say(true, tag + " console", logs.filter(l => !/^log: /.test(l)).slice(0, 6).join(" ; ") || "no warnings or errors");
    await p.screenshot({ path: `ui-shots/as-${tag}.png`, fullPage: true });
    await ctx.close();
  }
  await b.close();
})();
