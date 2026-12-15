import json,time,base64,urllib.request,urllib.error,sys
ORIG=["https://mc-kellytpepple.github.io","https://mckelly-pepple.vercel.app"]
def req(url,method="GET",body=None,headers=None,origin=None,timeout=150):
    h=dict(headers or {})
    if origin: h["Origin"]=origin
    data=body if isinstance(body,(bytes,type(None))) else (json.dumps(body).encode())
    if isinstance(body,dict) and "Content-Type" not in h: h["Content-Type"]="application/json"
    r=urllib.request.Request(url,data=data,method=method,headers=h)
    t=time.time()
    try:
        with urllib.request.urlopen(r,timeout=timeout) as x: return x.status,x.read(),dict(x.headers),time.time()-t
    except urllib.error.HTTPError as e: return e.code,e.read(),dict(e.headers),time.time()-t
    except Exception as e: return 0,str(e).encode(),{},time.time()-t
def show(name,ok,detail): print(("PASS" if ok else "FAIL"),"|",name,"|",detail,flush=True)
def cors(name,url,method="POST",hdr="content-type"):
    for o in ORIG:
        r=urllib.request.Request(url,method="OPTIONS",headers={"Origin":o,"Access-Control-Request-Method":method,"Access-Control-Request-Headers":hdr})
        try:
            with urllib.request.urlopen(r,timeout=60) as x: h=dict(x.headers); s=x.status
        except urllib.error.HTTPError as e: h=dict(e.headers); s=e.code
        except Exception as e: show(f"{name} CORS {o}",False,str(e)); continue
        ao=h.get("access-control-allow-origin") or h.get("Access-Control-Allow-Origin")
        show(f"{name} CORS preflight from {o}",ao in("*",o),f"status={s} allow-origin={ao}")
O=ORIG[0]
# EDGAR
E="https://edgar-analyst.onrender.com"
cors("EDGAR",E+"/ask")
for q,exp in [("What was NVIDIA's net profit margin for the fiscal year ended January 28, 2024?","%"),("How many employees did Apple have in its fiscal 2024 10-K?","employ"),("What was NVIDIA's revenue in 2031?","")]:
    s,b,h,t=req(E+"/ask","POST",{"question":q},origin=O)
    try: j=json.loads(b)
    except: j={}
    ans=json.dumps(j)[:300]
    show("EDGAR ask: "+q[:48],s==200 and bool(j),f"{s} {t:.1f}s keys={list(j)[:6]} {ans[:220]}")
# Analyst
A="https://data-analyst-agent-mti6.onrender.com"
cors("Analyst",A+"/ask"); cors("Analyst upload",A+"/upload")
for q in ["Which country has the most customers?","What are the top 5 products by revenue?"]:
    s,b,h,t=req(A+"/ask","POST",{"question":q,"dataset":"demo"},origin=O)
    try: j=json.loads(b)
    except: j={}
    show("Analyst ask: "+q,s==200 and not j.get("error"),f"{s} {t:.1f}s {json.dumps(j)[:260]}")
csv="name,age,city\nAda,30,Lagos\nBen,25,Abuja\nChi,41,Lagos\n"
s,b,h,t=req(A+"/upload","POST",{"name":"t.csv","csv":csv},origin=O)
try: j=json.loads(b)
except: j={}
show("Analyst upload CSV",s==200 and j.get("rows")==3,f"{s} {json.dumps(j)[:200]}")
if j.get("dataset"):
    s,b,h,t=req(A+"/ask","POST",{"question":"How many people live in each city?","dataset":j["dataset"]},origin=O)
    show("Analyst ask on uploaded CSV",s==200,f"{s} {t:.1f}s {b[:260].decode(errors='ignore')}")
# Model Lab
M="https://model-lab-u625.onrender.com"
cors("ModelLab",M+"/train"); cors("ModelLab predict",M+"/predict")
s,b,h,t=req(M+"/samples",origin=O); show("ModelLab /samples",s==200,f"{s} {b[:120].decode(errors='ignore')}")
s,b,h,t=req(M+"/profile","POST",{"sample":"wine"},origin=O); 
try: pj=json.loads(b)
except: pj={}
show("ModelLab profile wine",s==200,f"{s} {t:.1f}s keys={list(pj)[:6]}")
s,b,h,t=req(M+"/train?target=cultivar","POST",{"sample":"wine"},origin=O)
try: jid=json.loads(b).get("job")
except: jid=None
show("ModelLab start training",s==200 and bool(jid),f"{s} {b[:100].decode(errors='ignore')}")
res=None
if jid:
    t0=time.time()
    while time.time()-t0<240:
        s,b,h,t=req(M+f"/jobs/{jid}",origin=O); j=json.loads(b)
        if j.get("status") in("done","error"): break
        time.sleep(2)
    res=j.get("result"); show("ModelLab training finished",j.get("status")=="done" and bool(res),f"{time.time()-t0:.0f}s status={j.get('status')} err={j.get('error')} keys={list(res or {})[:8]}")
    if res:
        sess=res.get("session")
        cols=[c["name"] for c in pj.get("columns",[]) if c["name"]!="cultivar"]
        vals={c:1.0 for c in cols}
        s,b,h,t=req(M+"/predict","POST",{"session":sess,"values":vals},origin=O)
        show("ModelLab predict",s==200,f"{s} {b[:200].decode(errors='ignore')}")
        s,b,h,t=req(M+f"/monitor?session={sess}","POST",json.dumps({"sample":"churn_later"}).encode(),{"Content-Type":"application/json"},origin=O)
        show("ModelLab monitor (drift sample; may need matching dataset)",s in(200,400),f"{s} {b[:160].decode(errors='ignore')}")
# Doc Extract
D="https://doc-extract-mvhp.onrender.com"
cors("DocExtract",D+"/extract")
import os
for f in ["sample-cafe.jpg","sample-market.jpg","sample-misprint.jpg"]:
    p="site/doc-extract/"+f
    if not os.path.exists(p): continue
    img="data:image/jpeg;base64,"+base64.b64encode(open(p,"rb").read()).decode()
    s,b,h,t=req(D+"/extract","POST",{"image":img},origin=O,timeout=170)
    try: j=json.loads(b)
    except: j={}
    r=j.get("receipt") or {}
    show("DocExtract "+f,s==200 and bool(r),f"{s} {t:.1f}s needs_review={j.get('needs_review')} total={r.get('total')} merchant={r.get('merchant')} err={j.get('error')}")
# Voice
V="https://voice-to-tasks.onrender.com"
cors("Voice",V+"/tasks"); cors("Voice audio",V+"/transcribe",hdr="content-type")
for mode,txt in [("reminders","Remind me to call Sam at 5pm tomorrow, it's urgent, and send the invoice by Friday."),("meeting","We agreed to move the launch to March. Dana will update the roadmap by Monday. Nobody has the budget yet.")]:
    s,b,h,t=req(V+"/tasks","POST",{"text":txt,"mode":mode},origin=O)
    try: j=json.loads(b)
    except: j={}
    show("Voice tasks "+mode,s==200 and bool(j) and not j.get("error"),f"{s} {t:.1f}s {json.dumps(j)[:300]}")
