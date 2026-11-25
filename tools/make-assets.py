"""
Genera el ícono, splash, logo y los gráficos de Play Store de Marginalia.
Requiere Pillow (pip install pillow) y la fuente Inter para el gráfico de funciones.
Uso (desde la raíz del proyecto):  python3 tools/make-assets.py
Para cambiar el color de la app, edita BG1/BG2 (degradado) aquí abajo.
"""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
os.makedirs("assets/images", exist_ok=True)
os.makedirs("store", exist_ok=True)

BG1, BG2 = (112, 19, 27), (166, 42, 52)        # degradado del fondo (centro ≈ #8D1B23)
PAGE, SHADE, LINE, SKY = (255, 248, 239), (240, 220, 196), (210, 156, 160), (124, 196, 232)
S = 4
N = 1024

def lerp(a, b, t): return a + (b - a) * t

def gradient(w, h, diag=1.0):
    img = Image.new("RGB", (w, h)); px = img.load()
    for y in range(h):
        for x in range(w):
            t = (x / w) * 0.75 + (y / h) * 0.25 if diag == 0 else (x + y) / (w + h)
            px[x, y] = tuple(int(lerp(BG1[i], BG2[i], t)) for i in range(3))
    return img

def book_layer(size):
    k = size / N
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(layer)
    P = lambda pts: [(x * k, y * k) for x, y in pts]
    d.polygon(P([(180, 360), (500, 420), (500, 770), (180, 710)]), fill=SHADE)
    d.polygon(P([(524, 420), (844, 360), (844, 710), (524, 770)]), fill=SHADE)
    d.polygon(P([(180, 330), (500, 390), (500, 740), (180, 680)]), fill=PAGE)
    d.polygon(P([(524, 390), (844, 330), (844, 680), (524, 740)]), fill=PAGE)
    for t in (0.2, 0.34, 0.48, 0.62, 0.76):
        for (a, b, c, e) in (((180, 330), (500, 390), (180, 680), (500, 740)), ((524, 390), (844, 330), (524, 740), (844, 680))):
            x0, y0 = lerp(a[0], c[0], t), lerp(a[1], c[1], t); x1, y1 = lerp(b[0], e[0], t), lerp(b[1], e[1], t)
            sx, sy = x1 - x0, y1 - y0
            d.line([((x0 + sx * .14) * k, (y0 + sy * .14) * k), ((x0 + sx * .86) * k, (y0 + sy * .86) * k)], fill=LINE, width=int(16 * k))
    d.polygon(P([(690, 358), (770, 344), (770, 610), (730, 570), (690, 612)]), fill=SKY)
    return layer

def icon(size_out, with_bg, rounded, scale=1.0):
    size = size_out * S
    img = (gradient(size, size).convert("RGBA") if with_bg else Image.new("RGBA", (size, size), (0, 0, 0, 0)))
    layer = book_layer(size)
    if scale != 1.0:
        ns = int(size * scale); small = layer.resize((ns, ns), Image.LANCZOS)
        layer = Image.new("RGBA", (size, size), (0, 0, 0, 0)); layer.paste(small, ((size - ns) // 2, (size - ns) // 2), small)
    img = Image.alpha_composite(img, layer)
    if rounded:
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=255)
        img.putalpha(mask)
    return img.resize((size_out, size_out), Image.LANCZOS)

icon(1024, True, False).convert("RGB").save("assets/images/icon.png")
icon(1024, False, False, 0.62).save("assets/images/adaptive-icon.png")
icon(1024, True, True).save("assets/images/splash-icon.png")
icon(48, True, True).save("assets/images/favicon.png")
icon(256, True, True).save("assets/images/logo.png")
icon(512, True, False).convert("RGB").save("store/icon-512.png", optimize=True)

# ---- Gráfico de funciones 1024x500 ----
FB = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"; FR = "/usr/share/fonts/opentype/inter/Inter-Regular.otf"; FS = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"
def fit(path, text, max_w, start, d):
    size = start
    while size > 10:
        f = ImageFont.truetype(path, size)
        if d.textlength(text, font=f) <= max_w: return f
        size -= 2
    return ImageFont.truetype(path, 10)

def feature(lang, out):
    name, tag, sub, pills = {
        "es": ("Marginalia", "Lee, anota y aprende", "Tus notas, citas y vocabulario de lectura.", ["Notas", "Vocabulario", "Escanea texto"]),
        "en": ("Marginalia", "Read, note, learn", "Your reading notes, quotes and vocabulary.", ["Notes", "Vocabulary", "Scan text"]),
    }[lang]
    W, H = 1024 * S // 2, 500 * S // 2   # 2x
    k2 = 2
    img = gradient(W, H, 0).convert("RGBA")
    bk = book_layer(500 * k2)
    shadow = Image.new("RGBA", bk.size, (0, 0, 0, 0)); shadow.paste((60, 8, 14, 110), mask=bk.split()[3])
    shadow = shadow.filter(ImageFilter.GaussianBlur(14 * k2))
    bx, by = W - 500 * k2 - 8 * k2, (H - 500 * k2) // 2 + 18 * k2
    img.alpha_composite(shadow, (bx + 6 * k2, by + 14 * k2)); img.alpha_composite(bk, (bx, by))
    d = ImageDraw.Draw(img); left, max_w = 64 * k2, 470 * k2
    d.text((left, 92 * k2), name, font=fit(FB, name, max_w, 92 * k2, d), fill=PAGE)
    d.text((left, 205 * k2), tag, font=fit(FS, tag, max_w, 40 * k2, d), fill=(255, 214, 217))
    d.text((left, 262 * k2), sub, font=fit(FR, sub, max_w, 26 * k2, d), fill=PAGE)
    styles = [(SKY, (16, 70, 98)), ((255, 232, 233), (112, 19, 27)), (PAGE, (110, 30, 38))]
    fp = ImageFont.truetype(FS, 22 * k2); x, y = left, 338 * k2
    for text, (bg, fg) in zip(pills, styles):
        tw = d.textlength(text, font=fp); pw, ph = int(tw + 36 * k2), 52 * k2
        d.rounded_rectangle([x, y, x + pw, y + ph], radius=ph // 2, fill=bg)
        d.text((x + pw / 2, y + ph / 2 + 1 * k2), text, font=fp, fill=fg, anchor="mm")
        x += pw + 12 * k2
    img.convert("RGB").resize((1024, 500), Image.LANCZOS).save(out, optimize=True)

if os.path.exists(FB):
    feature("es", "store/feature-graphic-es.png"); feature("en", "store/feature-graphic-en.png")
print("assets listos")
