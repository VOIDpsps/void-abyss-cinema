// SPDX-License-Identifier: GPL-3.0-only
// The picture to share, 1080 x 1350, in the colors of the theme in use.
import { FORK } from "../fork/identity";

export interface Picture { title: string; big: string; unit: string; line: string; genres: string; heading: string; top: { name: string; time: string; poster: HTMLImageElement | null }[] }

const W = 1080, H = 1350, PAD = 80;

export async function drawPicture(p: Picture): Promise<Uint8Array> {
    const css = getComputedStyle(document.documentElement);
    const color = (name: string, other: string) => css.getPropertyValue(`--${name}`).trim() || other;
    const font = getComputedStyle(document.body).fontFamily || "sans-serif";
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const c = canvas.getContext("2d")!;
    const text = (s: string, x: number, y: number, size: number, weight: number, fill: string, max = W - 2 * PAD) => {
        c.fillStyle = fill;
        c.font = `${weight} ${size}px ${font}`;
        let out = s;
        while (out.length > 1 && c.measureText(out).width > max) out = `${out.replace(/…$/, "").slice(0, -1).trimEnd()}…`;
        c.fillText(out, x, y);
        return c.measureText(out).width;
    };
    const ink = color("primary-foreground-color", "#fff"), soft = color("foreground-color-secondary", "#bbb");
    const accent = color("accent-background-color", "#7b5bf5");
    const back = c.createLinearGradient(0, H, W, 0);
    back.addColorStop(0, color("background-color-primary", "#0c0b11"));
    back.addColorStop(1, color("background-color-secondary", "#1a173e"));
    c.fillStyle = back;
    c.fillRect(0, 0, W, H);

    text(p.title, PAD, 130, 56, 700, ink);
    const wide = text(p.big, PAD, 330, 180, 800, accent, 640);
    text(p.unit, PAD + wide + 28, 330, 40, 600, ink, W - 2 * PAD - wide - 28);
    text(p.line, PAD, 405, 36, 500, soft);
    if (p.genres) text(p.genres, PAD, 460, 36, 500, soft);
    text(p.heading, PAD, 570, 36, 600, ink);
    p.top.forEach((t, i) => {
        const y = 600 + i * 128;
        c.save();
        c.beginPath();
        c.roundRect(PAD, y, 74, 110, 10);
        c.clip();
        c.fillStyle = color("overlay-color", "rgba(128,128,128,.25)");
        c.fillRect(PAD, y, 74, 110);
        if (t.poster) {
            const scale = Math.max(74 / t.poster.width, 110 / t.poster.height);
            const w = t.poster.width * scale, h = t.poster.height * scale;
            c.drawImage(t.poster, PAD + (74 - w) / 2, y + (110 - h) / 2, w, h);
        }
        c.restore();
        text(t.name, PAD + 104, y + 52, 40, 600, ink, W - 2 * PAD - 104);
        text(t.time, PAD + 104, y + 94, 30, 500, soft, W - 2 * PAD - 104);
    });
    text(FORK.NAME, PAD, H - 50, 28, 600, soft);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
    if (!blob) throw new Error("no picture");
    return new Uint8Array(await blob.arrayBuffer());
}
