"""Genera iconos Finext: hexágono blanco, pluma negra, exterior transparente."""
from pathlib import Path
from collections import deque
from PIL import Image

root = Path(__file__).resolve().parent
src = Image.open(root / "finext-source.png").convert("RGBA")
w, h = src.size
px = src.load()

# Outside transparency reachable from corners
outside = [[False] * w for _ in range(h)]
starts = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
q = deque(starts)
for x, y in starts:
    outside[y][x] = True
while q:
    x, y = q.popleft()
    if px[x, y][3] >= 16:
        continue
    for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
        if 0 <= nx < w and 0 <= ny < h and not outside[ny][nx]:
            outside[ny][nx] = True
            q.append((nx, ny))

# Feather holes (transparent but not outside) → solid black
feather = 0
for y in range(h):
    for x in range(w):
        r, g, b, a = px[x, y]
        if a < 16 and not outside[y][x]:
            px[x, y] = (0, 0, 0, 255)
            feather += 1
        elif a < 16:
            px[x, y] = (0, 0, 0, 0)

bbox = src.getbbox()
mark = src.crop(bbox) if bbox else src
print("source", src.size, "bbox", bbox, "feather_px", feather)

SIZE = 1024
out = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
pad = 56
inner = SIZE - pad * 2
ratio = min(inner / mark.width, inner / mark.height)
nw = max(1, int(mark.width * ratio))
nh = max(1, int(mark.height * ratio))
logo = mark.resize((nw, nh), Image.Resampling.LANCZOS)
out.alpha_composite(logo, ((SIZE - nw) // 2, (SIZE - nh) // 2))

out.save(root / "icon.png")
for size in (16, 24, 32, 48, 64, 128, 256, 512):
    out.resize((size, size), Image.Resampling.LANCZOS).save(root / f"icon-{size}.png")

app = root.parent
out.resize((256, 256), Image.Resampling.LANCZOS).save(app / "electron" / "icon.png")
out.resize((256, 256), Image.Resampling.LANCZOS).save(app / "public" / "brand" / "app-icon.png")
(app / "dist" / "brand").mkdir(parents=True, exist_ok=True)
out.resize((256, 256), Image.Resampling.LANCZOS).save(app / "dist" / "brand" / "app-icon.png")

preview = Image.open(root / "icon-256.png")
wh = bl = None
for y in range(256):
    for x in range(256):
        r, g, b, a = preview.getpixel((x, y))
        if a > 200 and r > 200 and wh is None:
            wh = (x, y)
        if a > 200 and r < 30 and g < 30 and b < 30 and bl is None:
            bl = (x, y)
print("corner", preview.getpixel((0, 0)), "white", wh, "black", bl)
print("pngs ok")
