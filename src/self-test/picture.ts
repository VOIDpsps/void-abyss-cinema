// SPDX-License-Identifier: GPL-3.0-only
// Reads the pattern that the videos of the self-test carry in each frame. Pure.
import type { Pattern, Seen } from "./types";

/** The average of the middle of a square, as [r, g, b]. The edges are left out: scaling mixes them with what is around. */
function average(pixels: Uint8Array, width: number, area: { x: number; y: number; w: number; h: number }): [number, number, number] {
    const x0 = Math.floor(area.x + area.w * 0.3), x1 = Math.max(x0 + 1, Math.ceil(area.x + area.w * 0.7));
    const y0 = Math.floor(area.y + area.h * 0.3), y1 = Math.max(y0 + 1, Math.ceil(area.y + area.h * 0.7));
    const sum = [0, 0, 0];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) for (let c = 0; c < 3; c++) sum[c] += pixels[(y * width + x) * 4 + 2 - c];
    const count = (x1 - x0) * (y1 - y0);
    return [sum[0] / count, sum[1] / count, sum[2] / count];
}

/** `pixels` is BGRA. The video is in the middle, as large as it fits, with bars at the sides or above and below. */
export function readPattern(pixels: Uint8Array, width: number, height: number, pattern: Pattern, ratio = 16 / 9): Seen {
    const w = Math.min(width, height * ratio), h = w / ratio;
    if (w < 160 || pixels.length < width * height * 4) return { frame: null, colorError: null };
    const left = (width - w) / 2, top = (height - h) / 2;
    const at = (box: { x: number; y: number; w: number; h: number; step: number }, i: number) =>
        average(pixels, width, { x: left + (box.x + box.step * i) * w, y: top + box.y * h, w: box.w * w, h: box.h * h });

    // A square that is neither black nor white is not a number: it is another picture, or two mixed
    const squares = Array.from({ length: pattern.bits.count + 2 }, (_, i) => {
        const light = at(pattern.bits, i).reduce((a, b) => a + b) / 3;
        return light < 70 ? 0 : light > 185 ? 1 : null;
    });
    const bits = squares.slice(0, pattern.bits.count), [parity, always] = squares.slice(pattern.bits.count);
    const ones = bits.filter((b) => b === 1).length;
    if (bits.includes(null) || always !== 1 || parity !== ones % 2) return { frame: null, colorError: null };

    const errors = pattern.colors.rgb.flatMap((rgb, i) => at(pattern.colors, i).map((v, c) => Math.abs(v - parseInt(rgb.slice(c * 2, c * 2 + 2), 16))));
    return { frame: bits.reduce<number>((n, b, i) => n + (b ? 2 ** i : 0), 0), colorError: Math.round(Math.max(...errors) * 10) / 10 };
}
