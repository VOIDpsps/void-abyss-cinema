// SPDX-License-Identifier: GPL-3.0-only
// Page side: the cast and similar titles under a title's page, and its synopsis in the language of
// the person. The synopsis is only drawn over Stremio's by the stylesheet; the rest is one block at
// the end of the column, outside of what React manages. Stremio keeps that column at the bottom of the
// window, which would leave the block out of sight: while there is one, the column starts at the top.
import { ipcRenderer } from "electron";
import { onLanguage } from "../i18n/live";
import { forkLang } from "../look/texts";
import type { Person, Similar, TitleDetails } from "./tmdb";
import { DETAILS_TEXTS } from "./texts";

export const DETAILS_KEY = "voidDetails"; // localStorage: "off" turns it off
export const detailsOn = (): boolean => localStorage.getItem(DETAILS_KEY) !== "off";

const STYLE = `
[data-void-overview] { font-size: 0 !important; }
[data-void-scenes]::after { content: attr(data-void-scenes); padding: .2rem .6rem; border-radius: 1rem; font-size: .8125rem; font-weight: 600; white-space: nowrap; color: var(--foreground-color-primary, #fff); background: var(--surface-background-color, rgba(128, 128, 128, .2)); }
[data-void-overview]::before { content: attr(data-void-overview); font-size: .9375rem; }
html[data-void-details] [class*="details-"] [class*="hero-"] > :is([class*="hero-"], [class*="episode-"]) { min-height: 0; }
html[data-void-details] [class*="details-"] [class*="hero-"] > :is([class*="hero-"], [class*="episode-"]) > :is([class*="logo-"], [class*="art-"]) { margin-bottom: 0; }
#voidDetails { flex: none; padding: 2.25rem 0 2.5rem; max-width: 46rem; color: var(--foreground-color-primary, #fff); }
#voidDetails h2 { margin: 0 0 1rem; font-size: 1.05rem; font-weight: 600; }
#voidDetails h2:not(:first-child) { margin-top: 2rem; }
#voidDetails .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr)); gap: 1.25rem 1rem; }
#voidDetails a { display: block; min-width: 0; border-radius: .75rem; color: inherit; text-decoration: none; cursor: pointer; outline-offset: .25rem; }
#voidDetails a:focus-visible { outline: 2px solid var(--accent-background-color, #7b5bf5); }
#voidDetails .pic { display: flex; align-items: center; justify-content: center; width: 100%; aspect-ratio: 2 / 3; border-radius: .75rem; overflow: hidden; background: var(--surface-background-color, rgba(128, 128, 128, .2)); font-size: 1.5rem; font-weight: 600; opacity: .95; transition: opacity .15s; }
#voidDetails .cast .pic { aspect-ratio: 1; border-radius: 50%; }
#voidDetails a:hover .pic { opacity: .75; }
#voidDetails img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% 20%; }
#voidDetails .cast a { text-align: center; }
#voidDetails b, #voidDetails small { display: block; padding: 0 2px; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#voidDetails b { margin-top: .6rem; font-size: .85rem; font-weight: 600; }
#voidDetails small { margin-top: .15rem; font-size: .78rem; opacity: .7; }
`;

const node = <K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
};

function card(name: string, line: string, picture: string, href: string): HTMLAnchorElement {
    const a = node("a");
    a.href = href;
    a.title = line ? `${name}, ${line}` : name;
    const pic = node("div", "pic");
    const initials = () => pic.replaceChildren(name.split(/\s+/).map((w) => [...w][0]).slice(0, 2).join(""));
    if (picture) {
        const img = node("img");
        img.alt = "";
        img.loading = "lazy";
        img.addEventListener("error", initials);
        img.src = picture;
        pic.append(img);
    } else initials();
    a.append(pic, node("b", "", name));
    if (line) a.append(node("small", "", line));
    return a;
}

const personCard = (p: Person) => card(p.name, p.role, p.photo, `#/search?search=${encodeURIComponent(p.name)}`);

function similarCard(s: Similar): HTMLElement {
    const a = card(s.name, s.year, s.poster, "#");
    a.addEventListener("click", async (e) => {
        e.preventDefault();
        const from = location.hash;
        const id = await ipcRenderer.invoke("details:imdb", { kind: s.kind, tmdb: s.tmdb }) as string | null;
        if (location.hash !== from) return; // already somewhere else
        // Without an IMDb ID, the search is the way to it
        location.hash = id ? `#/detail/${s.kind}/${id}` : `#/search?search=${encodeURIComponent(s.name)}`;
    });
    return a;
}

function block(details: TitleDetails): HTMLElement | null {
    const tx = DETAILS_TEXTS[forkLang()];
    const el = node("div");
    el.id = "voidDetails";
    const section = (title: string, className: string, cards: HTMLElement[]) => {
        if (!cards.length) return;
        const grid = node("div", `grid ${className}`);
        grid.append(...cards);
        el.append(node("h2", "", title), grid);
    };
    section(tx.cast, "cast", details.cast.map(personCard));
    section(tx.similar, "similar", details.similar.map(similarCard));
    return el.firstChild ? el : null;
}

/** #/detail/series/tt0903747[/tt0903747:1:2] */
export function titleOf(hash: string): { kind: string; id: string } | null {
    const [, kind, id] = /^#\/detail\/(movie|series)\/(tt\d+)(?:[/?]|$)/.exec(hash) ?? [];
    return id ? { kind, id } : null;
}

let shown = ""; // title and language on screen
let current: TitleDetails | null = null;
let built: HTMLElement | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

/** The column at the top of the page, with room for the block under it. */
const raise = (on: boolean) => document.documentElement.toggleAttribute("data-void-details", on);

function clear(): void {
    raise(false);
    current = null;
    built?.remove();
    built = null;
    for (const name of ["data-void-overview", "data-void-scenes"]) document.querySelectorAll(`[${name}]`).forEach((el) => el.removeAttribute(name));
}

async function follow(): Promise<void> {
    const title = detailsOn() ? titleOf(location.hash) : null;
    const lang = forkLang();
    const next = title ? `${title.kind}/${title.id}/${lang}` : "";
    if (next === shown) return draw();
    shown = next;
    clear();
    if (!title) return;
    // Already while TMDB is asked, so that the page does not jump when the answer comes
    const hasKey = await ipcRenderer.invoke("details:has-key") as boolean;
    if (shown !== next || !hasKey) return;
    raise(true);
    const found = await ipcRenderer.invoke("details:find", { ...title, lang }) as TitleDetails | null;
    if (shown !== next) return;
    built = found && block(found);
    raise(built !== null);
    current = found;
    draw();
}

function draw(): void {
    if (!current) return;
    // The page of the title: a "hero" inside the column that scrolls, also called "hero"
    const hero = document.querySelector<HTMLElement>('[class*="details-"] [class*="hero-"] > [class*="hero-"]:has(> [class*="spacer-"])');
    if (!hero) return;
    if (built && built.previousElementSibling !== hero) hero.after(built);
    const facts = current.scenes && hero.querySelector<HTMLElement>(':scope > [class*="facts-"]');
    if (facts) facts.dataset.voidScenes = DETAILS_TEXTS[forkLang()].scenes[current.scenes as "none"];
    const text = hero.querySelector<HTMLElement>(':scope > [class*="description-"]');
    // The page of an episode has a heading and its own synopsis
    const own = Boolean(hero.querySelector(":scope > h1"));
    if (!text) return;
    const overview = own || forkLang() === "en" ? "" : current.overview;
    if (!overview) text.removeAttribute("data-void-overview");
    else if (text.dataset.voidOverview !== overview) text.dataset.voidOverview = overview;
}

/** After a change in the settings. */
export function refreshDetails(): void {
    shown = "";
    clear();
    void follow();
}

export function setupDetails(): void {
    const style = node("style");
    style.id = "voidDetailsStyle";
    style.textContent = STYLE;
    document.head.append(style);
    window.addEventListener("hashchange", () => void follow());
    onLanguage(() => void follow());
    new MutationObserver((records) => {
        if (!current || !location.hash.startsWith("#/detail") || !records.some((r) => r.addedNodes.length)) return;
        timer ??= setTimeout(() => { timer = null; draw(); }, 60);
    }).observe(document.body, { childList: true, subtree: true });
    void follow();
}
