// SPDX-License-Identifier: GPL-3.0-only
// Fonts that come with the app. The original's list also offers fonts that Windows does not have:
// choosing one changed nothing, because mpv silently used Arial instead.
import { join } from "path";

export const BUNDLED_FONTS: Record<string, { normal: string; bold: string }> = {
    Roboto: { normal: "Roboto-Regular.ttf", bold: "Roboto-Bold.ttf" },
    "Open Sans": { normal: "OpenSans-Regular.ttf", bold: "OpenSans-Bold.ttf" },
};
const bundled = new Set(Object.keys(BUNDLED_FONTS).map((f) => f.toLowerCase()));

/** Seen from dist/subtitles. mpv reads files of its own, so it needs the copy outside of app.asar. */
export const fontsDir = (forMpv: boolean): string => {
    const dir = join(__dirname, "..", "..", "assets", "fonts");
    return forMpv ? dir.replace(/app\.asar(?=[\\/])/, "app.asar.unpacked") : dir;
};

/** `installed`: names in lower case; empty while they are not known. */
export const fontAvailable = (name: string, installed: ReadonlySet<string>): boolean =>
    installed.size === 0 || installed.has(name.toLowerCase()) || bundled.has(name.toLowerCase());
