const { chromium } = require("playwright"); const fs=require("fs"); fs.mkdirSync("ui-shots",{recursive:true});
(async()=>{const b=await chromium.launch();
for(let i=1;i<=3;i++){
 const ctx=await b.newContext({viewport:{width:1280,height:1000}}); const p=await ctx.newPage(); p.setDefaultTimeout(120000); const log=[];
 p.on("response",r=>{ if(/queue|predict|run|upload/.test(r.url())) log.push(r.status()+" "+r.request().method()+" "+r.url().replace(/https:\/\/[^/]+/,"").slice(0,60));});
 p.on("console",m=>{if(m.type()==="error")log.push("CONSOLE "+m.text().slice(0,150));});
 await p.goto("https://my-first-ai-image-classifier.onrender.com/",{waitUntil:"load"});
 await p.locator("input[type=file]").first().setInputFiles("site/ui-samples/"+(i===2?"leaf.jpg":"catdog.jpg"));
 await p.waitForTimeout(3000);
 await p.getByRole("button",{name:/submit/i}).first().click();
 await p.waitForTimeout(20000);
 const t=(await p.locator("body").innerText()).replace(/\s+/g," ");
 console.log("TRY "+i+" | "+t.slice(t.indexOf("Prediction"),t.indexOf("Prediction")+160)+" | "+log.slice(0,6).join(" ; "));
 await p.screenshot({path:"ui-shots/animal5_"+i+".png"}); await ctx.close();}
await b.close();})();
