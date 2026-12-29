// SPDX-License-Identifier: GPL-3.0-only
// The background of the subtitles in the embedded player. Stremio only sends its color, which was
// enough up to mpv 0.37. Since then mpv paints it as a shadow, and a shadow of size 0 is nothing:
// the box needs "sub-border-style". No Electron here: the controller hands over the player.

/** Space around the text, in mpv's units (a picture 720 tall). */
export const BOX_MARGIN = 6;
const PLAIN = "outline-and-shadow";
const BOX = "background-box";

export interface MpvProperties {
    get(name: string): unknown;
    set(name: string, value: string | number): void;
}

/** "#AARRGGBB" from Stremio, "#RRGGBB" from a plugin. */
export function isVisible(color: unknown): boolean {
    const [, alpha] = /^#([0-9a-f]{2})[0-9a-f]{6}$/i.exec(String(color)) ?? [];
    return alpha === undefined ? /^#[0-9a-f]{6}$/i.test(String(color)) : parseInt(alpha, 16) > 0;
}

export class SubtitleBox {
    private readonly own: boolean;
    private readonly shadow: number;

    /** Call once, before anything is played: what is there then comes from the person's mpv.conf. */
    constructor(private readonly mpv: MpvProperties) {
        let style: unknown;
        try {
            style = mpv.get("sub-border-style");
        } catch {
            // An older mpv, which paints the box by itself
        }
        this.own = style === PLAIN;
        this.shadow = Number(this.own ? mpv.get("sub-shadow-offset") : 0) || 0;
    }

    background(color: unknown): void {
        if (!this.own) return;
        const box = isVisible(color);
        this.mpv.set("sub-border-style", box ? BOX : PLAIN);
        this.mpv.set("sub-shadow-offset", box ? BOX_MARGIN : this.shadow);
    }
}
