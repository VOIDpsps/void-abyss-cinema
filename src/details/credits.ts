// SPDX-License-Identifier: GPL-3.0-only
// In a movie, when the credits begin: whether it is worth staying. TMDB says if there is a scene, and TheIntroDB, when
// it has the movie, the moment the credits begin.
import { ipcRenderer } from "electron";
import { playerRoute } from "../discord-card/playerState";
import { forkLang } from "../look/texts";
import { readPosition } from "../preload/ui/playerPosition";
import { SKIP_CREDITS } from "../skip/channels";
import { detailsOn } from "./page";
import { DETAILS_TEXTS } from "./texts";
import type { TitleDetails } from "./tmdb";

const MINUTE = 60_000, EVERY = 1000, ON_SCREEN = 12_000;
/** Without a known moment. By then the credits have begun in nearly every movie, so the end of the story is left alone. */
const LAST = 4 * MINUTE;

/** When to say it. Times of another cut of the movie are not used. */
export function noticeAt(credits: number | null, duration: number): number {
    const fits = credits !== null && credits > duration * 0.6 && credits < duration - MINUTE / 2;
    return fits ? credits : duration - LAST;
}

let movie = ""; // address of the one that plays
let wait: { text: string; credits: number | null } | null = null;
let shown: HTMLElement | null = null;

async function prepare(hash: string, id: string): Promise<void> {
    const lang = forkLang();
    const found = await ipcRenderer.invoke("details:find", { kind: "movie", id, lang }) as TitleDetails | null;
    if (!found?.scenes || movie !== hash) return;
    const credits = await ipcRenderer.invoke(SKIP_CREDITS, id).catch(() => null) as number | null;
    if (movie === hash) wait = { text: DETAILS_TEXTS[lang].credits[found.scenes], credits };
}

function show(text: string): void {
    const el = shown = document.createElement("div");
    el.id = "void-credits-notice";
    el.setAttribute("role", "status");
    el.textContent = text;
    el.style.cssText = "position:fixed;right:3rem;bottom:9rem;z-index:2147483000;padding:1.05rem 1.75rem;border-radius:1.75rem;font:600 1.1rem/1.3 PlusJakartaSans,'Segoe UI',sans-serif;" +
        "color:#fff;background:rgba(15,13,32,.85);box-shadow:0 .5rem 1.5rem rgba(0,0,0,.4);pointer-events:none";
    (document.fullscreenElement ?? document.body).append(el);
    setTimeout(() => el.remove(), ON_SCREEN);
}

export function setupCreditsNotice(): void {
    setInterval(() => {
        const route = playerRoute(location.hash), hash = route?.type === "movie" && /^tt\d+$/.test(route.id) ? location.hash.split("?")[0] : "";
        if (hash !== movie) {
            movie = hash;
            wait = null;
            shown?.remove();
            if (hash && detailsOn()) void prepare(hash, route!.id);
        }
        const at = wait && readPosition();
        // Something short is not the movie (a trailer, a file that is still opening)
        if (!wait || !at || at.durationMs < 20 * MINUTE || at.timeMs < noticeAt(wait.credits, at.durationMs)) return;
        show(wait.text);
        wait = null; // once
    }, EVERY);
}
