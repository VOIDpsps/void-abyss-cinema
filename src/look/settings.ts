// SPDX-License-Identifier: GPL-3.0-only
// How the interface is laid out: choices of the person, kept on this PC.
export interface Look {
    /** Continue Watching with wide pictures instead of posters. */
    wideCovers: boolean;
    /** A line under each cover: what is left to watch, or year and rating. */
    coverInfo: boolean;
    /** The side menu goes to the top. */
    topMenu: boolean;
    /** The sources of a title under a button for each quality (src/sources). */
    sources: boolean;
}
export const LOOK_KEY = "voidLook";
export const WELCOME_KEY = "voidWelcome";
/** Raise it when the welcome has something new to show: it then opens once more for everyone. */
export const WELCOME_VERSION = "1";
export const DEFAULT_LOOK: Look = { wideCovers: true, coverInfo: true, topMenu: false, sources: true };

export function parseLook(raw: string | null): Look {
    let saved: Record<string, unknown> = {};
    try {
        const v = JSON.parse(raw ?? "{}") as unknown;
        if (v && typeof v === "object") saved = v as Record<string, unknown>;
    } catch { /* damaged: use the defaults */ }
    const pick = (k: keyof Look) => (typeof saved[k] === "boolean" ? saved[k] as boolean : DEFAULT_LOOK[k]);
    return { wideCovers: pick("wideCovers"), coverInfo: pick("coverInfo"), topMenu: pick("topMenu"), sources: pick("sources") };
}
