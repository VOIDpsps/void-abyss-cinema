// SPDX-License-Identifier: GPL-3.0-only
// The graphics card decodes into a surface that may be larger than the video, and on Windows mpv reads the picture right
// from it (d3d11va, without a copy). At the last lines it also reads a little of what is after the picture, which is
// empty: a green line at the bottom. mpv's manual tells of it, in --d3d11va-zero-copy, but the option to avoid it does
// not work with the way this app draws. So the picture stops 4 lines before, with as much of the sides, to keep its shape.

interface Mpv {
    get(name: string): unknown;
    set(name: string, value: string): void;
}

const LINES = 4;
/** The sizes that FFmpeg gives to the surfaces of each format. H.264 fills all of its own, so there is nothing empty. */
const SURFACE: Record<string, number> = { hevc: 128, av1: 128, vp9: 16 };

export function edgeCrop(format: string, decoder: string, width: number, height: number): string {
    const step = decoder === "d3d11va" ? SURFACE[format] : undefined;
    if (!step || !(width >= 64) || !(height >= 64) || (width % step === 0 && height % step === 0)) return "";
    const even = (n: number) => 2 * Math.round(n / 2), h = even(height) - LINES, w = Math.min(even(width), even((h * width) / height));
    return `${w}x${h}+${even((width - w) / 2)}+0`;
}

/** What the person has in mpv.conf stays. */
export class GreenEdge {
    private ours = "";

    constructor(private readonly mpv: Mpv) {}

    /** Another file: the picture of the last one says nothing about it. */
    reset(): void {
        if (!this.ours) return;
        this.ours = "";
        try { this.mpv.set("video-crop", ""); } catch { /* closing */ }
    }

    /** When the video starts, and after its decoder changes. */
    check(): void {
        try {
            const now = String(this.mpv.get("video-crop") ?? "");
            if (now && now !== this.ours) return;
            const crop = edgeCrop(String(this.mpv.get("video-format") ?? ""), String(this.mpv.get("hwdec-current") ?? ""), Number(this.mpv.get("width")), Number(this.mpv.get("height")));
            if (crop === this.ours) return;
            this.mpv.set("video-crop", crop);
            this.ours = crop && String(this.mpv.get("video-crop") ?? "");
        } catch { /* the line is better than no video */ }
    }
}
