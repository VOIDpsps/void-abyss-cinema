# SPDX-License-Identifier: GPL-3.0-only
# Draws the app icon: an eclipse (the void) with a play mark. Usage: python3 make_icon.py <images dir>
import sys
import numpy as np
from PIL import Image, ImageDraw

S = 1024
y, x = np.mgrid[0:S, 0:S].astype(float)
dx, dy = x - S / 2, y - S / 2
r = np.hypot(dx, dy)
angle = np.arctan2(dy, dx)

img = np.zeros((S, S, 4))
disc = np.clip(488 - r, 0, 1)
img[..., :3] = np.array([11, 9, 16])
img[..., 3] = disc

# Ring of light: teal to amber around the circle, brighter at the top right
t = (np.sin(angle + 0.8) + 1) / 2
ring = t[..., None] * np.array([38, 208, 190]) + (1 - t[..., None]) * np.array([255, 176, 72])
core = np.clip(1 - np.abs(r - 372) / 34, 0, 1) ** 0.6
glow = np.exp(-((r - 372) / 62) ** 2) * 0.55
w = np.clip(core + glow, 0, 1) * (0.62 + 0.38 * np.cos(angle + np.pi / 4))
w = np.clip(w, 0, 1)[..., None]
img[..., :3] = img[..., :3] * (1 - w) + ring * w
img = Image.fromarray(np.dstack([img[..., :3], img[..., 3] * 255]).clip(0, 255).astype("uint8"), "RGBA")

mark = Image.new("L", (S, S), 0)
d = ImageDraw.Draw(mark)
pts = [(432, 372), (432, 652), (668, 512)]
d.polygon(pts, fill=255)
d.line(pts + pts[:2], fill=255, width=44, joint="curve")
for p in pts:
    d.ellipse([p[0] - 22, p[1] - 22, p[0] + 22, p[1] + 22], fill=255)
img.paste((245, 241, 232, 255), (0, 0), mark)

out = sys.argv[1]
img.resize((512, 512), Image.LANCZOS).save(f"{out}/icon.png")
img.save(f"{out}/icon.ico", sizes=[(n, n) for n in (16, 20, 24, 32, 40, 48, 64, 128, 256)])
img.save(f"{out}/icon.icns")
