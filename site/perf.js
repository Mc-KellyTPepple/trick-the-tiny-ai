// Loads the home page in real Chrome under a slow-4G profile and reports timings and bytes. Same-origin only; home page does not wake any server.
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  for (const [name, down, lat] of [["fast", null, 0], ["slow-4G (1.6 Mbps, 150 ms)", 1.6e6 / 8, 150], ["slow-3G (400 kbps, 400 ms)", 400e3 / 8, 400]]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, isMobile: true, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: lat, downloadThroughput: down ?? -1, uploadThroughput: down ?? -1 });
    let bytes = 0; const big = [];
    cdp.on("Network.loadingFinished", (e) => { bytes += e.encodedDataLength; });
    cdp.on("Network.responseReceived", (e) => big.push([e.response.url, e.response.encodedDataLength]));
    await page.addInitScript(() => { window.__lcp = 0; new PerformanceObserver((l) => { for (const x of l.getEntries()) window.__lcp = x.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); });
    const t0 = Date.now();
    await page.goto(process.env.BASE + "/", { waitUntil: "load", timeout: 120000 });
    const loadMs = Date.now() - t0;
    await page.waitForTimeout(1500);
    const m = await page.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; const fcp = performance.getEntriesByName("first-contentful-paint")[0]; return { dcl: Math.round(n.domContentLoadedEventEnd), fcp: Math.round(fcp ? fcp.startTime : 0), lcp: Math.round(window.__lcp) }; });
    const res = await page.evaluate(() => performance.getEntriesByType("resource").map((r) => [r.name.replace(location.origin, ""), Math.round(r.encodedBodySize / 1024)]).sort((a, b) => b[1] - a[1]).slice(0, 8));
    console.log(JSON.stringify({ profile: name, loadMs, ...m, totalKB: Math.round(bytes / 1024), top: res }));
    await ctx.close();
  }
  await b.close();
})();
