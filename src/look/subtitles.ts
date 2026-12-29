// SPDX-License-Identifier: GPL-3.0-only
// Ready-made subtitle styles. They only fill in Stremio's own subtitle colors (Settings > Player), so
// they work in both players and can still be adjusted there.
import { createOptionRow } from "../components/ui-controls/uiControls";
import Helpers from "../utils/Helpers";
import { lookTexts, type LookTexts } from "./texts";

interface Preset { text: string; background: string; outline: string }
export const SUBTITLE_PRESETS: Record<keyof LookTexts["subNames"], Preset> = {
    plain: { text: "#FFFFFFFF", background: "#00000000", outline: "#000000FF" }, // Stremio's default
    yellow: { text: "#FFE27AFF", background: "#00000000", outline: "#000000FF" },
    box: { text: "#FFFFFFFF", background: "#000000B3", outline: "#00000000" },
    soft: { text: "#EDE6DAFF", background: "#00000066", outline: "#00000000" },
};
type Name = keyof typeof SUBTITLE_PRESETS;

const full = (c: unknown) => { const v = String(c ?? "").toUpperCase(); return v.length === 7 ? `${v}FF` : v; };
export function presetOf(settings: any): Name | null {
    const hidden = (c: string) => (c.endsWith("00") ? "none" : c);
    const same = (a: unknown, b: string) => hidden(full(a)) === hidden(b);
    return (Object.keys(SUBTITLE_PRESETS) as Name[]).find((n) => {
        const p = SUBTITLE_PRESETS[n];
        return same(settings?.subtitlesTextColor, p.text) && same(settings?.subtitlesBackgroundColor, p.background) && same(settings?.subtitlesOutlineColor, p.outline);
    }) ?? null;
}

const STYLE = `
.void-subs{flex-wrap:wrap}
.void-subs .enhanced-option-content{flex:1 0 100%;display:block}
.void-subs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(9.5rem,1fr));gap:.75rem;padding:3px;overflow:visible}
.void-subs-grid button{display:flex;flex-direction:column;gap:.5rem;cursor:pointer;overflow:visible;font-weight:600;color:var(--foreground-color-primary,#fff)}
.void-subs-grid button > span:first-child{display:flex;align-items:flex-end;justify-content:center;width:100%;height:5.5rem;padding:.6rem;border-radius:.6rem;background:linear-gradient(170deg,#7fa3b5,#c9a27e 55%,#4b3a35 56%)}
.void-subs-grid button:hover > span:first-child{outline:2px solid color-mix(in srgb,var(--foreground-color-primary,#fff) 45%,transparent)}
.void-subs-grid button[aria-pressed=true] > span:first-child,.void-subs-grid button:focus-visible > span:first-child{outline:3px solid var(--accent-color,#7b5bf5)}
.void-subs-grid b{padding:.1rem .4rem;font-size:.95rem;font-weight:600;line-height:1.35;text-align:center}
`;

export function createSubtitlePresets(): HTMLElement {
    const tx = lookTexts();
    const grid = document.createElement("div");
    grid.className = "void-subs-grid";
    const style = document.createElement("style");
    style.textContent = STYLE;
    const mark = (name: Name | null) => grid.querySelectorAll<HTMLElement>("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.preset === name)));
    for (const name of Object.keys(SUBTITLE_PRESETS) as Name[]) {
        const p = SUBTITLE_PRESETS[name];
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.preset = name;
        b.setAttribute("aria-pressed", "false");
        const picture = document.createElement("span");
        const line = document.createElement("b");
        line.textContent = tx.sample;
        line.style.color = p.text;
        line.style.backgroundColor = p.background;
        if (!p.outline.endsWith("00")) line.style.textShadow = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1.4], [0, 1.4], [-1.4, 0], [1.4, 0]].map(([x, y]) => `${x}px ${y}px 0 ${p.outline}`).join(",");
        picture.append(line);
        const label = document.createElement("span");
        label.textContent = tx.subNames[name];
        b.append(picture, label);
        b.addEventListener("click", () => void use(name).then((ok) => { if (ok) mark(name); }));
        grid.append(b);
    }
    void Helpers._eval(`Promise.resolve(core.getState("ctx")).then((c) => { const s = c.profile.settings; return { subtitlesTextColor: s.subtitlesTextColor, subtitlesBackgroundColor: s.subtitlesBackgroundColor, subtitlesOutlineColor: s.subtitlesOutlineColor }; })`)
        .then((s) => mark(presetOf(s)));
    const row = createOptionRow({ label: tx.subs, description: tx.subsDesc, content: grid, className: "void-subs" });
    row.prepend(style);
    return row;
}

async function use(name: Name): Promise<boolean> {
    const p = SUBTITLE_PRESETS[name];
    const change = { subtitlesTextColor: p.text, subtitlesBackgroundColor: p.background, subtitlesOutlineColor: p.outline };
    // The core takes the whole set of settings at once: read the current one and change only the colors
    const result = await Helpers._eval(`Promise.resolve(core.getState("ctx")).then((c) => core.dispatch({ action: "Ctx", args: { action: "UpdateSettings", args: { ...c.profile.settings, ...${JSON.stringify(change)} } } })).then(() => true)`);
    return result === true;
}
