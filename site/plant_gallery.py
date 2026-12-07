"""Fetch freely licensed leaf photos from Wikimedia Commons per disease search term, run the plant model on them, save thumbnails,
attribution and the model's real output. Takes up to 3 candidates per term for human review (labels come from the search term)."""
import io, json, os, re, subprocess, sys
import requests
from PIL import Image

UA = {"User-Agent": "portfolio-plant-demo/1.0 (https://mckelly-pepple.vercel.app; mckelly2014@gmail.com)"}
OK = re.compile(r"^(CC0|CC BY(-SA)?( [\d.]+)?|Public domain|PD)", re.I)
TERMS = [("Apple___Apple_scab", "apple scab leaf"), ("Apple___Cedar_apple_rust", "cedar apple rust leaf"),
         ("Grape___Black_rot", "grape black rot leaf"), ("Corn_(maize)___Common_rust_", "corn common rust leaf"),
         ("Potato___Late_blight", "potato late blight leaf"), ("Tomato___Early_blight", "tomato early blight leaf"),
         ("Tomato___Late_blight", "tomato late blight leaf"), ("Tomato___Leaf_Mold", "tomato leaf mold"),
         ("Tomato___Septoria_leaf_spot", "tomato septoria leaf spot"), ("Squash___Powdery_mildew", "squash powdery mildew leaf"),
         ("Tomato___Spider_mites Two-spotted_spider_mite", "tomato spider mite leaf"), ("Cherry_(including_sour)___Powdery_mildew", "cherry powdery mildew leaf"),
         ("Peach___Bacterial_spot", "peach bacterial spot leaf"), ("Strawberry___Leaf_scorch", "strawberry leaf scorch"),
         ("Tomato___healthy", "tomato leaf healthy"), ("Apple___healthy", "apple leaf healthy")]
PER = 3
subprocess.run(["git", "clone", "-q", "--depth", "1", "https://github.com/Mc-KellyTPepple/plant-disease-diagnosis", "p"], check=True)
P = os.path.abspath("p"); sys.path.insert(0, P); os.chdir(P)
import classifier as c
from disease_info import DISEASE_INFO
os.chdir(os.path.dirname(P))
name = lambda lab: DISEASE_INFO.get(lab, {}).get("name", lab)
os.makedirs("plant-gallery/img", exist_ok=True)
items = []
for lab, q in TERMS:
    r = requests.get("https://commons.wikimedia.org/w/api.php", headers=UA, params={
        "action": "query", "format": "json", "generator": "search", "gsrsearch": f"{q} filetype:bitmap", "gsrnamespace": 6, "gsrlimit": 30,
        "prop": "imageinfo", "iiprop": "url|extmetadata|size|mime", "iiurlwidth": 640}).json()
    pages = sorted(r.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 0))
    n = 0
    for pg in pages:
        ii = (pg.get("imageinfo") or [None])[0]
        if not ii or ii.get("mime") != "image/jpeg" or ii["width"] < 500: continue
        md = ii.get("extmetadata", {})
        lic = md.get("LicenseShortName", {}).get("value", "")
        if not OK.match(lic): continue
        author = re.sub(r"<[^>]+>", "", md.get("Artist", {}).get("value", "unknown")).strip()[:80]
        img = Image.open(io.BytesIO(requests.get(ii["thumburl"], headers=UA, timeout=60).content)).convert("RGB")
        fn = f"{len(items)+1:02d}.jpg"; img.save(f"plant-gallery/img/{fn}", quality=80)
        probs = c.probabilities(img); a = c.assess(probs)
        order = [int(i) for i in probs.argsort()[::-1]]
        items.append({"img": fn, "term": q, "truthLabel": lab, "truth": name(lab), "title": pg["title"], "author": author, "license": lic,
                      "page": ii["descriptionurl"], "level": a["level"],
                      "top": [{"name": name(c.LABELS[o]), "label": c.LABELS[o], "p": round(float(probs[o]), 3)} for o in order[:4]]})
        n += 1
        if n == PER: break
json.dump({"items": items}, open("plant-gallery/gallery.json", "w"), indent=1)
for i in items: print(i["img"], i["truth"], "->", i["top"][0]["name"], i["level"])
