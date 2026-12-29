# SPDX-License-Identifier: GPL-3.0-only
# Draws the small badges of the Discord card, in the style of the app icon (make_icon.py): dark disc,
# ring from amber to teal and an ivory mark. Discord shows them at about 24 px, cut in a circle, so the
# ring is wider and brighter than the icon's and the marks are large.
# Usage: python3 make_badges.py <folder>
import sys
import numpy as np
from PIL import Image, ImageDraw

S = 1024
y, x = np.mgrid[0:S, 0:S].astype(float)
r, angle = np.hypot(x - S / 2, y - S / 2), np.arctan2(y - S / 2, x - S / 2)
t = (np.sin(angle + 0.8) + 1) / 2
ring = t[..., None] * np.array([38, 208, 190]) + (1 - t[..., None]) * np.array([255, 176, 72])
core = np.clip((44 - np.abs(r - 464)) / 10, 0, 1)
glow = np.exp(-((r - 464) / 70) ** 2) * 0.45
w = (np.clip(core + glow, 0, 1) * (0.86 + 0.14 * np.cos(angle + np.pi / 4)))[..., None]
BASE = Image.fromarray((np.array([11, 9, 16]) * (1 - w) + ring * w).clip(0, 255).astype("uint8"), "RGB")


def play(d, cx, cy, size, fill=255):
    """A play mark with round corners; size = half of its height."""
    pts = [(cx - size * 0.62, cy - size), (cx - size * 0.62, cy + size), (cx + size, cy)]
    k = size * 0.16
    d.polygon(pts, fill=fill)
    d.line(pts + pts[:2], fill=fill, width=int(2 * k), joint="curve")
    for px, py in pts:
        d.ellipse([px - k, py - k, px + k, py + k], fill=fill)


def playing(d):
    play(d, 500, 512, 168)


def paused(d):
    for left in (356, 556):
        d.rounded_rectangle([left, 336, left + 112, 688], 40, fill=255)


def menu(d):
    for left in (342, 532):
        for top in (342, 532):
            d.rounded_rectangle([left, top, left + 150, top + 150], 38, fill=255)


def device(d):
    d.rounded_rectangle([372, 288, 652, 736], 62, fill=255)
    d.rounded_rectangle([424, 344, 600, 680], 20, fill=0)
    play(d, 502, 512, 66)


def private(d):
    d.ellipse([396, 270, 628, 520], fill=255)
    d.ellipse([456, 330, 568, 460], fill=0)
    d.rectangle([456, 390, 568, 500], fill=0)
    d.rounded_rectangle([340, 452, 684, 722], 56, fill=255)
    d.ellipse([476, 540, 548, 612], fill=0)
    d.rounded_rectangle([494, 580, 530, 662], 14, fill=0)


for draw in (playing, paused, menu, device, private):
    mark = Image.new("L", (S, S), 0)
    draw(ImageDraw.Draw(mark))
    big = mark.resize((1180, 1180), Image.LANCZOS).crop((78, 78, 78 + S, 78 + S))
    img = BASE.copy()
    img.paste((245, 241, 232), (0, 0), big)
    img.resize((512, 512), Image.LANCZOS).save(f"{sys.argv[1]}/{draw.__name__}.png", optimize=True)
