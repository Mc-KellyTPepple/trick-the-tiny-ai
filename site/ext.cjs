const { chromium } = require("playwright"); const fs=require("fs"); fs.mkdirSync("ui-shots",{recursive:true});
const UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
(async()=>{const b=await chromium.launch();
for(const [n,u] of [["sentinel","https://sentinel-vision-indol.vercel.app/"],["lightface","https://lightface-hybrid-ai.vercel.app/"],["talentmatch","https://talentmatch-ai-frontend.vercel.app/"],["rag-frontend","https://rag-frontend-swart-nu.vercel.app/"],["habit","https://habit-pings.onrender.com/"],["nexora","https://nexorabusinessai.com/home"],
 ["site-trick","https://mc-kellytpepple.github.io/trick-the-tiny-ai"],["site-evalkit","https://mc-kellytpepple.github.io/rag-evalkit"],["site-pets","https://mc-kellytpepple.github.io/pytorch-pets"],["site-ask-your-files","https://mc-kellytpepple.github.io/ask-your-files"],["site-habit","https://mc-kellytpepple.github.io/habit-tracker"],["site-animal","https://mc-kellytpepple.github.io/animal-classifier"],["site-plant","https://mc-kellytpepple.github.io/plant-disease"]]){
 const ctx=await b.newContext({viewport:{width:1280,height:900},userAgent:UA}); const p=await ctx.newPage(); p.setDefaultTimeout(60000); const log=[];
 p.on("response",r=>{const x=r.url(); if(r.status()>=400) log.push("HTTP "+r.status()+" "+x.slice(0,90));});
 p.on("requestfailed",r=>log.push("FAILED "+r.url().slice(0,90)+" "+(r.failure()||{}).errorText));
 p.on("console",m=>{if(m.type()==="error")log.push("CONSOLE "+m.text().slice(0,110));});
 p.on("pageerror",e=>log.push("PAGEERR "+e.message.slice(0,110)));
 let st="";
 try{const r=await p.goto(u,{waitUntil:"load",timeout:90000}); await p.waitForTimeout(6000); st=r.status()+" title="+(await p.title()).slice(0,50)+" text="+(await p.locator("body").innerText()).replace(/\s+/g," ").slice(0,160);}catch(e){st="EXC "+e.message.split("\n")[0];}
 console.log("##### "+n+" | "+st+"\n"+[...new Set(log)].slice(0,8).join("\n"));
 await p.screenshot({path:"ui-shots/"+n+"4.png"}).catch(()=>{}); await ctx.close();}
await b.close();})();
