"""Fetch freely licensed photos from Wikimedia Commons, run the animal classifier's ONNX model on them, save thumbnails + attribution.
Takes the first usable search results per term (no cherry-picking by outcome)."""
import io, json, os, re, subprocess, sys
import numpy as np, requests, onnxruntime as ort
from PIL import Image

UA = {"User-Agent": "portfolio-animal-demo/1.0 (https://mckelly-pepple.vercel.app; mckelly2014@gmail.com)"}
OK = re.compile(r"^(CC0|CC BY(-SA)?( [\d.]+)?|Public domain|PD)", re.I)
TERMS = [("cat", "domestic cat photograph"), ("dog", "domestic dog photograph"), ("bird", "bird photograph perched"),
         ("rabbit", "rabbit photograph"), ("horse", "horse photograph"), ("fox", "red fox photograph"),
         ("squirrel", "squirrel photograph"), ("lion", "lion photograph"), ("wolf", "wolf photograph"), ("penguin", "penguin photograph")]
PER = 2
subprocess.run(["git", "clone", "-q", "--depth", "1", "https://github.com/Mc-KellyTPepple/my-first-ai-image-classifier", "m"], check=True)
info = json.load(open("m/labels.json"))
sess = ort.InferenceSession("m/model/my_first_ai_image_classifier.onnx", providers=["CPUExecutionProvider"])
mean, std = np.array(info["mean"], np.float32), np.array(info["std"], np.float32)

def predict(img):  # same preprocessing as the app's predict.py
    x = np.array(img.convert("RGB").resize((info["img_size"],) * 2)).astype(np.float32) / 255.0
    x = np.expand_dims(np.transpose((x - mean) / std, (2, 0, 1)), 0).astype(np.float32)
    lg = sess.run(None, {info["input_name"]: x})[0][0]
    p = np.exp(lg - lg.max()); p /= p.sum()
    return {c: round(float(p[i]), 3) for i, c in enumerate(info["classes"])}

os.makedirs("animal-gallery/img", exist_ok=True)
items = []
for key, q in TERMS:
    r = requests.get("https://commons.wikimedia.org/w/api.php", headers=UA, params={
        "action": "query", "format": "json", "generator": "search", "gsrsearch": f"{q} filetype:bitmap", "gsrnamespace": 6, "gsrlimit": 30,
        "prop": "imageinfo", "iiprop": "url|extmetadata|size|mime", "iiurlwidth": 640}).json()
    pages = sorted(r.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 0))
    n = 0
    for pg in pages:
        ii = (pg.get("imageinfo") or [None])[0]
        if not ii or ii.get("mime") != "image/jpeg" or ii["width"] < 600: continue
        md = ii["extMetadata"] if "extMetadata" in ii else ii.get("extmetadata", {})
        lic = md.get("LicenseShortName", {}).get("value", "")
        if not OK.match(lic): continue
        author = re.sub(r"<[^>]+>", "", md.get("Artist", {}).get("value", "unknown")).strip()[:80]
        img = Image.open(io.BytesIO(requests.get(ii["thumburl"], headers=UA, timeout=60).content)).convert("RGB")
        name = f"{key}{n+1}.jpg"; img.save(f"animal-gallery/img/{name}", quality=80)
        items.append({"img": name, "kind": key, "title": pg["title"], "author": author, "license": lic, "page": ii["descriptionurl"], "probs": predict(img)})
        n += 1
        if n == PER: break
json.dump({"classes": info["classes"], "items": items}, open("animal-gallery/gallery.json", "w"), indent=1)
for i in items: print(i["img"], i["license"], max(i["probs"], key=i["probs"].get), i["probs"])
