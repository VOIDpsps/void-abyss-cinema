// SPDX-License-Identifier: GPL-3.0-only
// More options in Stremio's own menus of the player: the look of the subtitles, the audio mode, and
// the picture. They are the same options as in Settings > Player, for what changes from video to video.
import { createToggle } from "../components/ui-controls/uiControls";
import { t } from "../i18n/translate";
import { createPresetGrid } from "../look/subtitles";
import { forkLang, lookTexts } from "../look/texts";
import { mpvPlayerAPI } from "../preload/api/mpvPlayer";
import { applyAudioMode, getActiveAudioMode } from "../preload/ui/player/audioControls";
import { applySubtitleFont, getCachedSystemFonts, getSubtitleFontState, loadInstalledSystemFonts } from "../preload/ui/player/subtitleFontControl";
import { fontAvailable } from "../subtitles/fonts";
import { AUDIO_MODE_OPTIONS, parseAudioMode } from "../utils/AudioMode";
import { POPULAR_SUBTITLE_FONTS } from "../utils/SubtitleFont";
import { changeSubtitleStyle, readSubtitleStyle } from "./subtitleStyle";
import { PLAYER_MENU_TEXTS } from "./texts";

/** Told to the rest of the app, which has a key for the same option. */
export const ASPECT_EVENT = "void-aspect-ratio";
const RATIOS = [["default", ""], ["16:9", "16:9"], ["16:10", "16:10"], ["21:9", "21:9 (Ultrawide)"], ["4:3", "4:3"], ["fill", "Crop to Fill"]];

const STYLE = `
/* The preview over the bar has the time already: Stremio's covered the name of the chapter */
body:has(#stremio-enhanced-thumb-preview[style*="display: flex"]) [class*="seek-tooltip-"]{visibility:hidden}
.void-pm{color:var(--foreground-color-primary,#fff)}
.void-pm select{max-width:11rem;padding:.55rem 2.1rem .55rem 1rem;border:0;border-radius:2rem;font:inherit;font-weight:600;text-overflow:ellipsis;color:inherit;appearance:none;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='m1 1.5 5 5 5-5' fill='none' stroke='%23999' stroke-width='2'/%3E%3C/svg%3E") no-repeat right .9rem center/.7rem,var(--surface-background-color,rgba(255,255,255,.1));cursor:pointer;color-scheme:dark}
.void-pm option{color:#fff;background:#1c1b1a}
.void-pm select:focus-visible,.void-pm button:focus-visible{outline:2px solid var(--foreground-color-primary,#fff);outline-offset:2px}
.void-pm-row{display:flex;align-items:center;justify-content:space-between;gap:1rem;min-height:3.5rem;padding:0 1rem;overflow:visible}
.void-pm-row > span{line-height:1.25}
.void-pm-lines{margin-top:.5rem;padding-top:.5rem;border-top:1px solid var(--surface-background-color,rgba(255,255,255,.12));overflow:visible}
[class*="options-menu-container-"]:has(.void-pm){width:23rem}
[class*="audio-menu-"]:has(.void-pm) > [class*="container-"]{width:21rem;max-height:30rem}
[class*="subtitles-menu-container-"]:has(.void-pm){width:56rem;height:auto;flex-wrap:wrap}
[class*="subtitles-menu-container-"]:has(.void-pm) > :not(.void-pm){height:29.5rem}
.void-pm-subs{flex:0 0 100%;display:flex;align-items:center;gap:1.5rem;padding:1rem 1.8rem;border-top:1px solid var(--surface-background-color,rgba(255,255,255,.12));overflow:visible}
.void-pm-subs > *{overflow:visible}
#stremio-enhanced-subsync-menu-btn{flex:none;gap:.75rem!important;width:auto!important;height:3.5rem;margin:.5rem 2.2rem 1.25rem 1.5rem!important;padding:0 1.5rem!important;border:0!important;border-radius:3.5rem!important;font-size:1rem!important;font-weight:500!important;color:var(--foreground-color-primary,#fff)!important;background:var(--surface-background-color,rgba(255,255,255,.1))!important}
#stremio-enhanced-subsync-menu-btn:hover{background:color-mix(in srgb,var(--foreground-color-primary,#fff) 16%,transparent)!important}
#stremio-enhanced-subsync-menu-btn:focus-visible{outline:2px solid var(--foreground-color-primary,#fff);outline-offset:2px}
.void-pm-subs label,.void-pm-subs > div:last-child{display:flex;align-items:center;gap:.7rem;white-space:nowrap}
.void-pm-subs .void-subs-grid{display:flex;flex:1;gap:.75rem}
.void-pm-subs .void-subs-grid button{width:5rem}
.void-pm-subs .void-subs-grid button > span:first-child{align-items:center;height:3rem;padding:.3rem}
.void-pm-subs .void-subs-grid button > span:last-child{position:absolute;width:1px;height:1px;clip-path:inset(50%)}
`;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] => {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text) e.textContent = text;
    return e;
};
/** The keys of the player (space, arrows) must not act while an option of ours has the focus. */
function block(className: string): HTMLElement {
    const e = el("div", `void-pm ${className}`);
    for (const type of ["keydown", "keyup"]) e.addEventListener(type, (ev) => { if ((ev as KeyboardEvent).key !== "Escape") ev.stopPropagation(); });
    return e;
}
function choice(label: string, options: string[][], value: string, onChange: (v: string) => void): HTMLSelectElement {
    const s = el("select");
    s.setAttribute("aria-label", label);
    for (const [v, text] of options) s.append(new Option(text, v));
    s.value = value;
    s.addEventListener("change", () => onChange(s.value));
    return s;
}
function row(label: string, control: HTMLElement): HTMLElement {
    const r = el("div", "void-pm-row");
    r.append(el("span", "", label), control);
    return r;
}

function fillSubtitles(menu: Element): void {
    const tx = PLAYER_MENU_TEXTS[forkLang()];
    const mine = block("void-pm-subs");
    const grid = createPresetGrid("Abc");
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", lookTexts().subs);
    grid.querySelectorAll<HTMLElement>("button").forEach((b) => { b.title = b.lastElementChild?.textContent ?? ""; });

    const now = getSubtitleFontState();
    const list = (installed: string[]) => {
        const names = new Set(installed.map((f) => f.toLowerCase()));
        const known = POPULAR_SUBTITLE_FONTS.filter((f) => fontAvailable(f, names));
        return [["", tx.standard], ...[...new Set([...(now ? [now] : []), ...known])].map((f) => [f, f])];
    };
    const font = choice(tx.font, list(getCachedSystemFonts() ?? []), now ?? "", (v) => void applySubtitleFont(v || null));
    if (!getCachedSystemFonts()) void loadInstalledSystemFonts().then((fonts) => {
        if (!font.isConnected) return;
        const value = font.value;
        font.replaceChildren(...list(fonts).map(([v, text]) => new Option(text, v)));
        font.value = value;
    });
    const fontLabel = el("label", "", tx.font);
    fontLabel.append(font);

    const bold = createToggle({ id: "voidPlayerBold", title: tx.bold, checked: false, onChange: async (on) => { if (!await changeSubtitleStyle({ subtitlesBold: on })) bold.setChecked(!on); } });
    bold.el.setAttribute("aria-label", tx.bold);
    void readSubtitleStyle().then((s) => bold.setChecked(s.subtitlesBold === true));
    const boldBox = el("div");
    boldBox.append(el("span", "", tx.bold), bold.el);
    mine.append(grid, fontLabel, boldBox);
    menu.append(mine);
}

function fillAudio(menu: Element): void {
    const mine = block("void-pm-lines");
    const label = t("Audio Mode");
    mine.append(row(label, choice(label, AUDIO_MODE_OPTIONS.map((o) => [o.id, t(o.label)]), getActiveAudioMode(), (v) => void applyAudioMode(parseAudioMode(v), { showOsd: false }))));
    (menu.querySelector('[class*="container-"]') ?? menu).append(mine);
}

function fillPicture(menu: Element): void {
    const mine = block("void-pm-lines");
    const ratioLabel = t("Video Aspect Ratio"), smoothLabel = t("Frame Interpolation (Smooth Motion)");
    const ratio = choice(ratioLabel, RATIOS.map(([v, text]) => [v, v === "default" ? PLAYER_MENU_TEXTS[forkLang()].auto : t(text)]), "default", (v) => {
        window.dispatchEvent(new CustomEvent(ASPECT_EVENT, { detail: v }));
        mpvPlayerAPI.setAspectRatio(v).catch(() => {});
    });
    const smooth = createToggle({ id: "voidPlayerSmooth", title: smoothLabel, checked: false, onChange: (on) => { mpvPlayerAPI.setFrameInterpolation(on).catch(() => smooth.setChecked(!on)); } });
    smooth.el.setAttribute("aria-label", smoothLabel);
    void mpvPlayerAPI.getPlayerPrefs().then((p) => { ratio.value = p.aspectRatio || "default"; smooth.setChecked(Boolean(p.frameInterpolation)); }).catch(() => {});
    mine.append(row(ratioLabel, ratio), row(smoothLabel, smooth.el));
    menu.append(mine);
}

export function setupPlayerMenus(embeddedMpv: boolean): void {
    const style = el("style");
    style.textContent = STYLE;
    document.head.append(style);
    const menus: [string, (menu: Element) => void][] = [
        ['[class*="subtitles-menu-container-"]', fillSubtitles],
        ...(embeddedMpv ? [['[class*="options-menu-container-"]', fillPicture], ['[class*="audio-menu-"]', fillAudio]] as [string, (menu: Element) => void][] : []),
    ];
    const done = new WeakSet<Element>();
    new MutationObserver((records) => {
        if (!records.some((r) => r.addedNodes.length)) return;
        if (!location.hash.startsWith("#/player")) return;
        for (const [where, fill] of menus) {
            const menu = document.querySelector(where);
            if (!menu || done.has(menu)) continue;
            done.add(menu);
            fill(menu);
        }
    }).observe(document.body, { childList: true, subtree: true });
}
