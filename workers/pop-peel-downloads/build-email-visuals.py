#!/usr/bin/env python3
"""Build small email-safe assets from existing approved Pop & Peel artwork.
Generated module is a deployment build artifact, not a second source library.
"""
from pathlib import Path
from io import BytesIO
import base64
import json
import re
from PIL import Image, ImageOps
ROOT=Path(__file__).resolve().parents[2]
PUBLIC=ROOT/"public"/"pop-and-peel"
OUT=Path(__file__).with_name("email-visual-generated.mjs")
SOURCES={
 "general":"assets/pop-peel-hero.png",
 "card-gift":"cards/assets/papers/paper-envelope-ivory-scene.webp",
 "creative-canva-en":"assets/pp-creative-freebie-canva-en.jpg",
 "creative-canva-es":"assets/pp-creative-freebie-canva-es.jpg",
 "creative-notion-en":"assets/pp-creative-freebie-notion-en.jpg",
 "creative-notion-es":"assets/pp-creative-freebie-notion-es.jpg",
 "creative-90s":"assets/pp-freebie-90s-cartoon-stickers.png",
}
def jpg(source):
    with Image.open(source) as img:
        img=ImageOps.exif_transpose(img).convert("RGBA")
        img.thumbnail((720,720), Image.Resampling.LANCZOS)
        canvas=Image.new("RGB",img.size,(255,248,239))
        canvas.paste(img,mask=img.getchannel("A"))
        buf=BytesIO()
        canvas.save(buf,"JPEG",quality=84,optimize=True)
        data=buf.getvalue()
        if len(data)>350_000 or len(data)<1000:
            raise ValueError("Unexpected image size")
        return base64.b64encode(data).decode("ascii")
assets={key:jpg(PUBLIC/name) for key,name in SOURCES.items()}
mini=(PUBLIC/"planners/mini/index.html").read_text(encoding="utf-8")
match=re.search(r'<img\b[^>]*class="hero-art"[^>]*src="data:image/png;base64,([A-Za-z0-9+/=]+)"',mini)
if not match: raise ValueError("Missing existing Mini Planner artwork")
assets["mini-planner"]=jpg(BytesIO(base64.b64decode(match.group(1),validate=True)))
OUT.write_text("// Generated at deployment from existing approved Pop & Peel artwork.\nexport const generatedHeroes=Object.freeze("+json.dumps(assets,separators=(",",":"))+");\n",encoding="utf-8")
print("Prepared",len(assets),"distinct optimized email art sources:",sum(len(v) for v in assets.values()),"base64 bytes")
