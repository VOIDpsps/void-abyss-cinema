// SPDX-License-Identifier: GPL-3.0-only
// At the end of the bar of Stremio's player: how long the video is and, under it, at what time it ends. A click changes
// the first to what is left, and back. Stremio shows the time it ends in the same place instead, which makes the bar
// shorter while it is there: that turn is skipped. What is under the label takes no room from the bar.
import { ipcRenderer } from "electron";
import { createSelectOption } from "../components/ui-controls/uiControls";
import { localized } from "../i18n/live";
import { forkLang } from "../look/texts";
import { readPosition, readSpeed } from "../preload/ui/playerPosition";
import { SYSTEM_LOCALE } from "./channels";
import { PLAYER_MENU_TEXTS } from "./texts";

export const END_TIME_KEY = "voidEndTime", CLOCK_KEY = "voidClock"; // localStorage
const KEY = END_TIME_KEY, CLOCK = CLOCK_KEY;
const EVERY = 500;
type Mode = "length" | "left" | "end";
type Clock = "system" | "12" | "24";

const STYLE = `
[class*="seek-bar-container-"]:has(> #void-ends){position:relative;z-index:1;overflow:visible!important}
#void-ends{position:absolute;right:0;top:calc(50% + .8rem);width:max-content;padding:0 .35rem;font-size:.8125rem;line-height:1.1rem;font-variant-numeric:tabular-nums;color:var(--player-foreground-color,#fff);opacity:.7;cursor:pointer}
`;

/** What the text of the label is. Null: the video has not started, or it is a live one. */
export function modeOf(text: string): Mode | null {
    if (!/\d/.test(text)) return null;
    return /^[\d:]+$/.test(text) ? "length" : /^-?[\d:]+-?$/.test(text) ? "left" : "end";
}

const readClock = (): Clock => { const v = localStorage.getItem(CLOCK); return v === "12" || v === "24" ? v : "system"; };
let systemHour12 = false;

/** `hour12`: 4:24 PM or 16:24. */
export function endText(now: number, leftMs: number, speed: number, hour12: boolean, lang = forkLang()): string {
    const time = new Intl.DateTimeFormat(lang, { hour: hour12 ? "numeric" : "2-digit", minute: "2-digit", hourCycle: hour12 ? "h12" : "h23" }).format(now + Math.max(0, leftMs) / (speed > 0 ? speed : 1));
    return PLAYER_MENU_TEXTS[lang].ends.replace("{t}", time);
}

const find = () => document.querySelector<HTMLElement>('[class*="seek-bar-container-"] > [class*="button-container-"] > [class*="label-"], [class*="seek-bar-container-"] > :last-child:not(#void-ends) > [class*="label-"]');

export function setupEndTime(): void {
    const style = document.createElement("style");
    style.textContent = STYLE;
    document.head.append(style);
    void ipcRenderer.invoke(SYSTEM_LOCALE).then((locale: string) => {
        systemHour12 = new Intl.DateTimeFormat(locale || undefined, { hour: "numeric" }).resolvedOptions().hour12 === true;
    }).catch(() => {});

    const under = document.createElement("div");
    under.id = "void-ends";
    let label: HTMLElement | null = null, restored = false, skipping = false;
    const mode = () => modeOf(label?.textContent ?? "");
    under.addEventListener("click", (e) => { e.stopPropagation(); label?.click(); });

    const followed = new WeakSet<HTMLElement>();
    const follow = (now: HTMLElement) => {
        label = now;
        restored = false;
        // The same button may get another label: twice would click twice
        if (followed.has(now.parentElement!)) return;
        followed.add(now.parentElement!);
        // From what is left, Stremio goes to the time it ends, and then to the length: both at once, before it is drawn
        now.parentElement!.addEventListener("click", () => {
            if (skipping) return;
            const before = mode();
            if (before) localStorage.setItem(KEY, before === "length" ? "left" : "length");
            if (before !== "left") return;
            queueMicrotask(() => { skipping = true; label?.click(); skipping = false; });
        }, true);
    };

    setInterval(() => {
        const now = location.hash.startsWith("#/player") ? find() : null, at = now && readPosition(), bar = now?.closest('[class*="seek-bar-container-"]');
        if (!now || !bar || !at || at.durationMs <= 0 || !modeOf(now.textContent ?? "")) return under.remove();
        if (now !== label) follow(now);
        // What was chosen the last time, once for each video
        if (!restored) {
            restored = true;
            if (localStorage.getItem(KEY) === "left" && mode() === "length") now.click();
        }
        const clock = readClock(), text = endText(Date.now(), at.durationMs - at.timeMs, readSpeed(), clock === "system" ? systemHour12 : clock === "12");
        if (under.textContent !== text) under.textContent = text;
        if (under.parentElement !== bar) bar.append(under);
    }, EVERY);
}

/** In Settings > Player. */
export const createClockOption = (): HTMLElement => localized(() => {
    const tx = PLAYER_MENU_TEXTS[forkLang()];
    const { row, select } = createSelectOption({
        id: "voidClock", label: tx.clock, description: tx.clockDesc,
        options: [{ value: "system", label: tx.clockSystem }, { value: "24", label: "16:24" }, { value: "12", label: "4:24 PM" }],
        onChange: (v: string) => localStorage.setItem(CLOCK, v),
    });
    select.value = readClock();
    return row;
});
