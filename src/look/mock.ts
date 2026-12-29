// SPDX-License-Identifier: GPL-3.0-only
// A small drawing of the home screen, in the colors in use, to compare a choice on and off.
import type { Look } from "./settings";

export const MOCK_STYLE = `
.void-mock{position:relative;display:block;width:100%;aspect-ratio:16/10;border-radius:.6rem;overflow:hidden;background:linear-gradient(41deg,var(--background-color-primary),var(--background-color-secondary))}
.void-mock i{position:absolute;display:block;border-radius:3px;background:color-mix(in srgb,var(--foreground-color-primary) 26%,transparent)}
.void-mock i.on{background:var(--accent-background-color)}
.void-mock i.art{border-radius:5px;background:linear-gradient(160deg,var(--a) 55%,color-mix(in srgb,var(--a) 55%,#000) 56%)}
`;
const ART = ["#d8764e", "#8fb3a5", "#4d8790", "#e0b95a", "#b9667a", "#6d77a5", "#c98f76", "#7f9db3", "#75835c"];

export function createMock(look: Pick<Look, "wideCovers" | "topMenu">): HTMLElement {
    const mock = document.createElement("span");
    mock.className = "void-mock";
    mock.setAttribute("aria-hidden", "true");
    const box = (x: number, y: number, w: number, h: number, kind = "", art = "") => {
        const i = document.createElement("i");
        i.className = kind;
        Object.assign(i.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` });
        if (art) i.style.setProperty("--a", art);
        mock.append(i);
    };
    box(3, 5, 4, 6.4, "on"); // logo
    const left = look.topMenu ? 3 : 11;
    if (look.topMenu) {
        for (let n = 0; n < 5; n++) box(11 + n * 9, 7, 7, 2.6);
        box(11, 11.5, 7, 1.2, "on");
        box(62, 5, 25, 6.4);
    } else {
        for (let n = 0; n < 5; n++) box(3.3, 20 + n * 12, 3.4, 5.4, n ? "" : "on");
        box(33, 5, 34, 6.4);
    }
    box(92, 5, 4, 6.4);
    const width = 100 - left;
    const row = (y: number, count: number, ratio: number, first: number) => {
        box(left, y, 18, 3);
        const w = width / count - 1.6;
        for (let n = 0; n < count; n++) box(left + n * (w + 1.6), y + 6, w, w * ratio, "art", ART[(n + first) % ART.length]);
        return y + 6 + w * ratio + 6;
    };
    // The drawing is 16:10, so a height in % is 1.6 times the same width in %
    const next = look.wideCovers ? row(18, 3.6, 0.5625 * 1.6, 0) : row(18, 7.4, 1.46 * 1.6, 0);
    row(next, 7.4, 1.46 * 1.6, 3);
    return mock;
}
