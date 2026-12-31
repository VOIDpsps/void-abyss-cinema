// SPDX-License-Identifier: GPL-3.0-only
// The time at the end of the bar of Stremio's player changes with a click: how long the video is, how much is left,
// and at what time it ends. It always starts with the first. Here it starts with "Ends at 11:40 PM", or with what the
// person chose the last time.
const KEY = "voidEndTime"; // localStorage
type Mode = "length" | "left" | "end";
const EVERY = 500;

/** What the text of the label is. Null: the video has not started, or it is a live one. */
export function modeOf(text: string): Mode | null {
    if (!/\d/.test(text)) return null;
    return /^[\d:]+$/.test(text) ? "length" : /^-?[\d:]+-?$/.test(text) ? "left" : "end";
}

export function setupEndTime(): void {
    let label: HTMLElement | null = null, clicks = 0;
    setInterval(() => {
        if (!location.hash.startsWith("#/player")) return;
        const now = document.querySelector<HTMLElement>('[class*="seek-bar-container-"] > :last-child:not(:first-child) > [class*="label-"]');
        if (!now) return;
        if (now !== label) {
            label = now;
            clicks = 0;
            now.parentElement!.addEventListener("click", (e) => {
                if (e.isTrusted) setTimeout(() => { const mode = modeOf(now.textContent ?? ""); if (mode) localStorage.setItem(KEY, mode); }, 100);
            });
        }
        const mode = modeOf(now.textContent ?? "");
        // Three are enough to go round: after that it stays as it is, also when the person changes it
        if (!mode || clicks >= 3) return;
        if (mode === (localStorage.getItem(KEY) ?? "end")) clicks = 3;
        else { clicks++; now.click(); }
    }, EVERY);
}
