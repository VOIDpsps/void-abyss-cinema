// SPDX-License-Identifier: GPL-3.0-only
// In a movie: the credits and the scenes with them on the bar of the player, and, when the credits begin, whether it is
// worth staying. TMDB says if there is a scene (with a key), and TheIntroDB, when it has the movie, where the credits are.
import { ipcRenderer } from "electron";
import { playerRoute } from "../discord-card/playerState";
import { forkLang } from "../look/texts";
import { readPosition } from "../preload/ui/playerPosition";
import { SKIP_MOVIE } from "../skip/channels";
import { movieMarks, setMarks, type Mark } from "../skip/marks";
import { skipMode } from "../skip/player";
import type { Segment } from "../skip/segments";
import { detailsOn } from "./page";
import { DETAILS_TEXTS } from "./texts";
import type { Scenes, TitleDetails } from "./tmdb";

const MINUTE = 60_000, EVERY = 1000, ON_SCREEN = 12_000;
/** For a moment after another movie opens, the player may still tell the position and the length of the last one. */
const SETTLE = 5000;
/** Without a known moment. By then the credits have begun in nearly every movie, so the end of the story is left alone. */
const LAST = 4 * MINUTE;

export const noticeAt = (marks: Mark[], duration: number): number => marks.find((m) => m.type === "credits")?.start ?? duration - LAST;

/** What to say, with the moment of the scene when it is known: "... (2:05:46)". */
export function noticeText(scenes: Exclude<Scenes, "">, marks: Mark[], text: string): string {
    const scene = scenes === "none" ? undefined : marks.find((m) => m.type === "scene");
    if (!scene) return text;
    const s = Math.floor(scene.start / 1000), two = (n: number) => String(n).padStart(2, "0");
    return `${text} (${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)})`;
}

let movie = ""; // address of the one that plays
let since = 0;
let found: { scenes: Scenes; segments: Segment[]; marks: Mark[]; of: number } | null = null;
let told = false;
let shown: HTMLElement | null = null;

async function prepare(hash: string, id: string): Promise<void> {
    const [details, segments] = await Promise.all([
        detailsOn() ? ipcRenderer.invoke("details:find", { kind: "movie", id, lang: forkLang() }).catch(() => null) as Promise<TitleDetails | null> : null,
        skipMode() !== "off" ? ipcRenderer.invoke(SKIP_MOVIE, id).catch(() => []) as Promise<Segment[]> : [],
    ]);
    if (movie === hash) found = { scenes: details?.scenes ?? "", segments, marks: [], of: 0 };
}

function show(text: string): void {
    const el = shown = document.createElement("div");
    el.id = "void-credits-notice";
    el.setAttribute("role", "status");
    el.textContent = text;
    el.style.cssText = "position:fixed;right:3rem;top:6.5rem;z-index:2147483000;padding:1.05rem 1.75rem;border-radius:1.75rem;font:600 1.1rem/1.3 PlusJakartaSans,'Segoe UI',sans-serif;" +
        "color:#fff;background:rgba(15,13,32,.85);box-shadow:0 .5rem 1.5rem rgba(0,0,0,.4);pointer-events:none";
    (document.fullscreenElement ?? document.body).append(el);
    setTimeout(() => el.remove(), ON_SCREEN);
}

export function setupCreditsNotice(): void {
    setInterval(() => {
        const route = playerRoute(location.hash), hash = route?.type === "movie" && /^tt\d+$/.test(route.id) ? location.hash.split("?")[0] : "";
        if (hash !== movie) {
            movie = hash;
            since = Date.now();
            found = null;
            told = false;
            shown?.remove();
            if (hash) void prepare(hash, route!.id);
        }
        const at = found && readPosition();
        // Something short is not the movie (a trailer, a file that is still opening)
        if (!found || !at || at.durationMs < 20 * MINUTE || Date.now() - since < SETTLE) return;
        // Some files only tell their real length after a while
        if (Math.abs(at.durationMs - found.of) > 1000) {
            found.of = at.durationMs;
            setMarks(found.marks = movieMarks(found.segments, at.durationMs, found.scenes !== "" && found.scenes !== "none"));
        }
        if (told || !found.scenes || at.timeMs < noticeAt(found.marks, at.durationMs)) return;
        told = true;
        show(noticeText(found.scenes, found.marks, DETAILS_TEXTS[forkLang()].credits[found.scenes]));
    }, EVERY);
}
