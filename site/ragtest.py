import json,time,uuid,urllib.request,urllib.error
B="https://rag-api-c6b1.onrender.com"; O="https://mc-kellytpepple.github.io"
code="guest-"+uuid.uuid4().hex; H={"Authorization":"Bearer "+code,"Origin":O}
def call(path,method="GET",data=None,hdr=None,timeout=150):
    h=dict(H); h.update(hdr or {}); r=urllib.request.Request(B+path,data=data,method=method,headers=h); t=time.time()
    try:
        with urllib.request.urlopen(r,timeout=timeout) as x: return x.status,x.read().decode(errors="ignore"),dict(x.headers),time.time()-t
    except urllib.error.HTTPError as e: return e.code,e.read().decode(errors="ignore"),dict(e.headers),time.time()-t
    except Exception as e: return 0,str(e),{},time.time()-t
def show(n,ok,d): print(("PASS" if ok else "FAIL"),"|",n,"|",str(d)[:300],flush=True)
s,b,h,t=call("/health",timeout=170); show("health",s==200,f"{s} {t:.1f}s {b[:80]}")
s,b,h,t=call("/health?deep=true"); show("health deep (database reachable)",s==200,f"{s} {t:.1f}s {b[:120]}")
s,b,h,t=call("/documents"); show("list documents (guest)",s==200,f"{s} {b[:100]}")
doc="Kestrel Bakery handbook. The bakery opens at 6:45 am on weekdays. The head baker is Ngozi Adeyemi. Refunds are paid within 9 working days. The sourdough starter is named Biscuit.\n"*3
bd="----x"+uuid.uuid4().hex
body=(f"--{bd}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"bakery.txt\"\r\nContent-Type: text/plain\r\n\r\n{doc}\r\n--{bd}--\r\n").encode()
s,b,h,t=call("/documents","POST",body,{"Content-Type":"multipart/form-data; boundary="+bd}); show("upload",s==202,f"{s} {t:.1f}s {b[:160]}")
did=None
if s==202:
    try: did=json.loads(b).get("id")
    except: pass
st=None
for i in range(60):
    s,b,h,t=call("/documents")
    try: docs=json.loads(b)
    except: docs=[]
    if docs: st=docs[0]["status"]; did=did or docs[0]["id"]
    if st in("ready","failed"): break
    time.sleep(3)
show("indexing finished",st=="ready",f"status={st} chunks={docs[0].get('n_chunks') if docs else None} err={docs[0].get('error') if docs else None}")
for q,exp in [("What time does the bakery open on weekdays?","6:45"),("Who is the head baker?","Ngozi"),("What is the capital of Mars?",None)]:
    s,b,h,t=call("/chat","POST",json.dumps({"question":q,"history":[],"doc_ids":[did] if did else None}).encode(),{"Content-Type":"application/json"},timeout=170)
    ok = s==200 and (exp is None or exp in b)
    ev=[l[7:] for l in b.splitlines() if l.startswith("event: ")]
    show("chat: "+q,ok,f"{s} {t:.1f}s events={sorted(set(ev))} text={''.join(l for l in b.splitlines() if l.startswith('data:'))[:240]}")
if did:
    s,b,h,t=call("/documents/"+did,"DELETE"); show("cleanup delete",s==200,s)
