// SPDX-License-Identifier: GPL-3.0-only
// Changes the look of the subtitles for good and in the video that is playing. Stremio only reads
// its own setting when a subtitle is chosen, so its player is told as well.
import Helpers from "../utils/Helpers";

export interface SubtitleStyle { subtitlesTextColor: string; subtitlesBackgroundColor: string; subtitlesOutlineColor: string; subtitlesBold: boolean }
const KEYS: (keyof SubtitleStyle)[] = ["subtitlesTextColor", "subtitlesBackgroundColor", "subtitlesOutlineColor", "subtitlesBold"];
/** The function of Stremio's player for each setting. */
export const SETTERS = Object.fromEntries(KEYS.map((k) => [k, `set${k[0].toUpperCase()}${k.slice(1)}`])) as Record<keyof SubtitleStyle, string>;

export async function readSubtitleStyle(): Promise<Partial<SubtitleStyle>> {
    const all = await Helpers._eval(`Promise.resolve(core.getState("ctx")).then((c) => { const s = c.profile.settings; return Object.fromEntries(${JSON.stringify(KEYS)}.map((k) => [k, s[k]])); })`).catch(() => null);
    return all && typeof all === "object" ? all as Partial<SubtitleStyle> : {};
}

let last: Promise<unknown> = Promise.resolve();
/** One at a time: each change writes all the settings, and two at once would undo each other. */
export function changeSubtitleStyle(change: Partial<SubtitleStyle>): Promise<boolean> {
    const result = last.then(() => apply(change));
    last = result.catch(() => {});
    return result;
}

async function apply(change: Partial<SubtitleStyle>): Promise<boolean> {
    const calls = Object.entries(change).map(([k, v]) => [SETTERS[k as keyof SubtitleStyle], v]);
    // The core takes the whole set of settings at once: read the current one and change only this.
    // Then the player on the screen, if there is one: Stremio keeps it in its component.
    const saved = await Helpers._eval(`(async () => {
        const c = await core.getState("ctx");
        await core.dispatch({ action: "Ctx", args: { action: "UpdateSettings", args: { ...c.profile.settings, ...${JSON.stringify(change)} } } });
        const box = document.querySelector('[class*="player-container-"]');
        const key = box && Object.keys(box).find((k) => k.startsWith("__reactFiber$"));
        const isPlayer = (o) => typeof o?.setSubtitlesTextColor === "function" && typeof o.setSubtitlesBold === "function";
        let player = null;
        for (let f = key && box[key], n = 0; f && !player && n < 40; f = f.return, n++) {
            for (let h = f.memoizedState, m = 0; h && !player && m < 400; h = h.next, m++) {
                const s = h.memoizedState;
                player = [s, s?.current, Array.isArray(s) ? s[0] : null].find(isPlayer) ?? null;
            }
        }
        for (const [name, value] of player ? ${JSON.stringify(calls)} : []) player[name]?.(value);
        return true;
    })()`).catch(() => false);
    return saved === true;
}
