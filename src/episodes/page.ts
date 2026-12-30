// SPDX-License-Identifier: GPL-3.0-only
// Page side: asks Stremio for its list of new episodes now and then, and tells about what was not
// told yet. Stremio itself only looks when it opens or gets the focus, so nothing would be seen from
// the tray. No request of our own: it is the same one Stremio makes.
import { ipcRenderer } from "electron";
import { createToggleOption } from "../components/ui-controls/uiControls";
import { forkLang } from "../look/texts";
import Helpers from "../utils/Helpers";
import { libraryItems } from "../recap/library";
import { newEpisodes, noticeOf, type Told } from "./news";
import { EPISODE_TEXTS } from "./texts";

export const EPISODES_KEY = "voidEpisodes"; // localStorage: "on"
const TOLD_KEY = "voidEpisodesTold";
const FIRST = 30_000, ANSWER = 15_000, EVERY = 3 * 3600_000, AFTER_VIDEO = 5 * 60_000;

const on = (): boolean => localStorage.getItem(EPISODES_KEY) === "on";
let timer: ReturnType<typeof setTimeout> | undefined;

function told(): Told | null {
    try {
        const t = JSON.parse(localStorage.getItem(TOLD_KEY) ?? "null");
        return typeof t?.uid === "string" && typeof t.since === "number" && Array.isArray(t.videos) ? t : null;
    } catch {
        return null;
    }
}

async function look(): Promise<void> {
    await Helpers._eval(`core.dispatch({ action: "Ctx", args: { action: "PullNotifications" } })`);
    await new Promise((r) => setTimeout(r, ANSWER));
    const state = await Helpers._eval(`Promise.resolve(core.getState("ctx")).then((c) => ({ notifications: c.notifications, uid: c.profile.auth?.user?._id ?? "guest" }))`) as any;
    if (!state?.notifications || !on()) return;
    const names = new Map(libraryItems().map((i) => [i.id, i.name]));
    const result = newEpisodes(state.notifications, names, told(), state.uid, Date.now());
    const notice = noticeOf(result.news, EPISODE_TEXTS[forkLang()]);
    if (!notice || await ipcRenderer.invoke("episodes:tell", notice)) localStorage.setItem(TOLD_KEY, JSON.stringify(result.told));
}

function plan(wait: number): void {
    clearTimeout(timer);
    if (!on()) return;
    timer = setTimeout(() => {
        if (location.hash.startsWith("#/player")) return plan(AFTER_VIDEO);
        look().catch(() => { /* offline, or still starting: next time */ }).finally(() => plan(EVERY));
    }, wait);
}

export function setupEpisodes(): void {
    ipcRenderer.on("episodes:open", (_event, hash: string) => { location.hash = hash; });
    plan(FIRST);
}

export function createEpisodesOption(): HTMLElement {
    const tx = EPISODE_TEXTS[forkLang()];
    return createToggleOption({
        id: EPISODES_KEY, label: tx.label, description: tx.desc, checked: on(),
        onChange: (checked) => {
            localStorage.setItem(EPISODES_KEY, checked ? "on" : "off");
            plan(0); // the first look only takes note of what is already there
        },
    }).row;
}
