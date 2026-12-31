// SPDX-License-Identifier: GPL-3.0-only
// Applies the layout choices. Nothing is added to or moved in Stremio's page: only attributes and one
// stylesheet, so React keeps full control of its elements and turning an option off undoes it all.
import Helpers from "../utils/Helpers";
import { onLanguage } from "../i18n/live";
import { titleInfo, watchingInfo } from "./info";
import { LOOK_KEY, parseLook, type Look } from "./settings";
import { LOOK_STYLE } from "./style";
import { lookTexts } from "./texts";

const IMAGES = "https://images.metahub.space"; // where Stremio's own catalog gets its pictures from
const WAIT = 120;
const RETRY = 2000;
let look: Look = parseLook(null);
let timer: ReturnType<typeof setTimeout> | null = null;
let observer: MutationObserver | null = null;
const wide = new Map<string, Promise<boolean>>();
let watching = new Map<string, string>();
let titles = new Map<string, string>();
let readAt = 0;
let retries = 0;
let retry: ReturnType<typeof setTimeout> | null = null;
let missing = ""; // the titles nothing was found about yet
let stale = true; // something may have been watched since the last read

export const currentLook = (): Look => ({ ...look });
const listeners: (() => void)[] = [];
/** Called after a choice changes. */
export const onLook = (listener: () => void): void => { listeners.push(listener); };

export function changeLook(change: Partial<Look>): void {
    look = { ...look, ...change };
    localStorage.setItem(LOOK_KEY, JSON.stringify(look));
    apply();
    listeners.forEach((listener) => listener());
}

export function setupLook(): void {
    look = parseLook(localStorage.getItem(LOOK_KEY));
    const style = document.createElement("style");
    style.id = "voidLook";
    style.textContent = LOOK_STYLE;
    document.head.append(style);
    retries = 5;
    apply();
    onLanguage(() => { stale = true; schedule(); });
    window.addEventListener("hashchange", () => { stale = true; retries = 5; schedule(); });
}

function apply(): void {
    const root = document.documentElement;
    root.toggleAttribute("data-void-wide", look.wideCovers);
    root.toggleAttribute("data-void-info", look.coverInfo);
    root.toggleAttribute("data-void-top", look.topMenu);
    if (!look.wideCovers) document.querySelectorAll("[data-void-cover]").forEach((el) => el.removeAttribute("data-void-cover"));
    observer?.disconnect();
    observer = null;
    if (look.wideCovers || look.coverInfo) {
        observer = new MutationObserver((changes) => {
            if (!location.hash.startsWith("#/player") && changes.some((c) => c.addedNodes.length)) schedule();
        });
        observer.observe(document.body, { childList: true, subtree: true });
        schedule();
    }
}

function schedule(): void {
    timer ??= setTimeout(() => {
        timer = null;
        if (location.hash.startsWith("#/player")) return;
        if (look.wideCovers) covers();
        if (look.coverInfo) void info();
    }, WAIT);
}

const items = (scope: string) => [...document.querySelectorAll<HTMLElement>(`${scope} [class*="meta-item-container"]`)];
/** The title of a card, from its address: #/detail/series/tt0903747/… */
const idOf = (item: HTMLElement): string => {
    const parts = item.querySelector("a[href]")?.getAttribute("href")?.split("?")[0].split("/") ?? [];
    const at = parts.indexOf("detail");
    try { return at < 0 ? "" : decodeURIComponent(parts[at + 2] ?? ""); } catch { return ""; }
};

const exists = (url: string) => new Promise<boolean>((done) => {
    const img = new Image();
    img.onload = () => done(true);
    img.onerror = () => done(false);
    img.src = url;
});

function covers(): void {
    for (const item of items('[class*="continue-watching-row"]')) {
        const layer = item.querySelector<HTMLElement>('[class*="poster-image-layer"]');
        const id = idOf(item);
        if (!layer || layer.dataset.voidCover === id) continue;
        layer.removeAttribute("data-void-cover");
        if (!/^tt\d+$/.test(id)) continue; // without a wide picture, the poster fills the space
        const url = `${IMAGES}/background/medium/${id}/img`;
        if (!wide.has(id)) wide.set(id, exists(url));
        void wide.get(id)!.then((ok) => {
            if (!ok) { wide.delete(id); return; } // offline now, maybe not later
            if (!look.wideCovers || idOf(item) !== id) return;
            layer.style.setProperty("--void-cover", `url("${url}")`);
            layer.style.setProperty("--void-logo", `url("${IMAGES}/logo/medium/${id}/img")`);
            layer.dataset.voidCover = id;
        });
    }
}

/** The most recent titles of the library, as Stremio saves them on this PC: with position and length. */
function recentLibrary(): Record<string, any> {
    try {
        return JSON.parse(localStorage.getItem("library_recent") ?? "{}")?.items ?? {};
    } catch {
        return {};
    }
}

async function readTitles(): Promise<void> {
    readAt = Date.now();
    stale = false;
    const state = await Helpers._eval(`(async () => {
        const read = (m) => Promise.resolve(core.getState(m)).catch(() => null);
        const [preview, board, discover, search] = await Promise.all(["continue_watching_preview", "board", "discover", "search"].map(read));
        const slim = (i) => ({ id: i.id, releaseInfo: i.releaseInfo, imdbRating: i.imdbRating, links: (i.links ?? []).filter((l) => l.category === "imdb") });
        const pages = [board?.catalogs, discover?.catalog, search?.catalogs].flat(2); // Discover has one, the others have lists
        return {
            watching: (preview?.items ?? []).map((i) => ({ id: i._id, type: i.type, state: i.state })),
            titles: pages.flatMap((p) => Array.isArray(p?.content?.content) ? p.content.content.map(slim) : []),
        };
    })()`) as { watching?: any[]; titles?: any[] } | null;
    const tx = lookTexts();
    if (state?.watching) {
        const saved = recentLibrary();
        watching = new Map(state.watching.map((i) => [i.id, watchingInfo({ type: i.type, state: { ...saved[i.id]?.state, ...i.state } }, tx)]));
    }
    if (state?.titles) titles = new Map(state.titles.map((i) => [i.id, titleInfo(i)]));
}

async function info(): Promise<void> {
    const cards = items("");
    if (!cards.length) return;
    const known = (item: HTMLElement) => {
        // The library of Stremio has no year or rating: a few titles would have them, by chance
        if (item.closest('[class*="library-container"]')) return "";
        const id = idOf(item);
        return item.closest('[class*="continue-watching"]') ? watching.get(id) : titles.get(id);
    };
    // Titles still unknown: ask Stremio's memory again, at most once every 2 seconds. Some never will be
    // known (other catalogs), so without news on the page it gives up after a few tries.
    const unknown = () => cards.some((c) => known(c) === undefined);
    if (stale || (unknown() && Date.now() - readAt > RETRY)) {
        try { await readTitles(); } catch { stale = true; } // Stremio was too busy to answer
    }
    // Other titles on the page: they get their own tries, however long the page took to bring them
    const now = cards.filter((c) => known(c) === undefined).map(idOf).join();
    if (now !== missing) { missing = now; retries = 5; }
    if ((unknown() || stale) && retries > 0 && !retry) {
        retries--;
        retry = setTimeout(() => { retry = null; schedule(); }, RETRY + 100);
    }
    for (const card of cards) {
        const bar = card.querySelector<HTMLElement>('[class*="title-bar-container"]');
        if (!bar || bar.querySelector('[class*="caption-label"]')) continue; // Stremio wrote its own line
        const line = known(card);
        if (line) { if (bar.dataset.voidInfo !== line) bar.dataset.voidInfo = line; }
        else bar.removeAttribute("data-void-info");
    }
}
