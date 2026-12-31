// SPDX-License-Identifier: GPL-3.0-only
// The sources of a title under one button for each quality, the ones with more people sharing first. The rows are
// Stremio's own, so what they do stays the same: play, the menu of the right button, the last one used, the downloads.
import { onLanguage } from "../i18n/live";
import { currentLook, onLook } from "../look/apply";
import { bySeeds, QUALITIES, readSource, type Quality, type Source } from "./read";
import { SOURCES_STYLE } from "./style";
import { languageName, sourceTexts } from "./texts";

/** The quality that was opened last in each series, for its next episodes. A movie starts with everything closed. */
export const QUALITIES_KEY = "voidQualities";
const KEY = QUALITIES_KEY, SERIES = 100;
const WAIT = 80;

const known = new WeakMap<HTMLElement, { text: string; source: Source }>();
let observer: MutationObserver | null = null;
let timer: number | null = null;
let page = "";
/** What was chosen on this page: a quality, or null after closing it. Undefined: nothing yet. */
let chosen: Quality | null | undefined;
let mine = new Set<string>(); // languages of the person, read once for each look at the list
let shown = false; // the last used source was brought into view

const el = (tag: string, className: string, text = "", title = ""): HTMLElement => {
    const e = document.createElement(tag);
    e.className = className;
    e.textContent = text;
    if (title) e.title = title;
    return e;
};
/**
 * The languages chosen in Stremio, for the interface, the audio and the subtitles. English is not told apart: it is
 * what everything has until it says otherwise.
 */
function myLanguages(): Set<string> {
    let s: Record<string, unknown> = {};
    try { s = JSON.parse(localStorage.getItem("profile") ?? "{}")?.settings ?? {}; } catch { /* none */ }
    const codes = [s.interfaceLanguage, s.audioLanguage, s.secondaryAudioLanguage, s.subtitlesLanguage, s.secondarySubtitlesLanguage];
    return new Set(codes.map(base).filter((code) => code && code !== "en"));
}
/** "por", "pob" and "pt-BR" are "pt". */
function base(code: unknown): string {
    if (code === "pob") return "pt";
    try { return new Intl.Locale(String(code ?? "")).language; } catch { return ""; }
}
/** The series on the page, or null in a movie. */
const seriesId = (): string | null => /^#\/(?:detail|metadetails)\/(?!movie\/)[^/]+\/([^/?]+)/.exec(location.hash)?.[1] ?? null;
function qualities(): Record<string, Quality> {
    try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}; } catch { return {}; }
}
/** Null: it was closed, so the next episode starts closed too. */
function remember(quality: Quality | null): void {
    const id = seriesId();
    if (!id) return;
    const { [id]: _before, ...others } = qualities(), kept = Object.entries(others).slice(1 - SERIES);
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(quality ? [...kept, [id, quality]] : kept)));
}
const isDetails = () => /^#\/(?:detail|metadetails)\//.test(location.hash);
const label = (q: Quality): string => {
    const tx = sourceTexts();
    return q === "4k" ? "4K" : q === "sd" || q === "cam" || q === "other" ? tx[q] : q;
};

function facts(source: Source): HTMLElement {
    const tx = sourceTexts(), box = el("div", "void-facts");
    for (const name of source.hdr) box.append(el("span", "void-hdr", name));
    if (!source.hdr.length && source.quality !== "other" && source.quality !== "cam") box.append(el("span", "void-sdr", "SDR", tx.sdr));
    if (source.seeds !== null) {
        const people = el("span", `void-people${source.seeds ? "" : " void-nobody"}`, source.seeds.toLocaleString(), source.seeds ? tx.sharing.replace("{n}", source.seeds.toLocaleString()) : tx.nobody);
        people.append(el("span", "void-hidden", ` ${tx.people}`));
        box.append(people);
    }
    if (source.size) box.append(el("span", "", source.size, tx.size));
    if (source.site) box.append(el("span", "", source.site, tx.from));
    if (source.audio.length || source.several) {
        const line = el("span", "void-audio");
        line.append(el("i", "", `${tx.audio}: `));
        if (!source.audio.length) line.append(tx[source.several!]);
        source.audio.forEach((code, i) => line.append(i ? ", " : "", mine.has(base(code)) ? el("b", "void-mine", languageName(code), tx.mine) : languageName(code)));
        box.append(line);
    }
    return box;
}

/** Reads a row again only when Stremio changed its text: it uses the same row for other sources. */
function read(row: HTMLElement): Source | null {
    const info = row.querySelector<HTMLElement>('[class*="info-"]'), heading = info?.querySelector('[class*="heading-"]');
    if (!info || !heading) return null;
    const name = heading.querySelector<HTMLElement>('[class*="name-"], [class*="thumbnail-container"]');
    const description = info.querySelector('[class*="description-"]')?.textContent ?? "";
    const text = `${name?.title || name?.textContent || ""}\u0000${description}`;
    const before = known.get(row);
    if (before?.text === text && info.querySelector(":scope > .void-facts")) return before.source;
    const source = readSource(text.split("\u0000")[0], description);
    clean(row);
    // At the end, where Stremio puts nothing before them: the stylesheet has their place
    info.append(facts(source));
    if (source.rest !== description && source.rest) info.append(el("div", "void-rest", source.rest, description));
    known.set(row, { text, source });
    return source;
}

function clean(row: HTMLElement): void {
    row.querySelectorAll(".void-facts, .void-rest").forEach((e) => e.remove());
}

const lists = () => [...document.querySelectorAll<HTMLElement>('[class*="streams-"] [class*="groups-"]')].filter((list) => list.querySelector(':scope > section[class*="group-"]'));

function arrange(list: HTMLElement): void {
    const rows = [...list.querySelectorAll<HTMLElement>(':scope > section[class*="group-"] > [class*="stream-"]')].flatMap((row) => {
        const source = read(row);
        return source ? [{ row, source, last: row.hasAttribute("data-last-used") }] : [];
    });
    const groups = new Map(QUALITIES.map((q) => [q, rows.filter((r) => r.source.quality === q).sort((a, b) => bySeeds(a.source, b.source))] as const).filter(([, r]) => r.length));
    // Without any quality to tell apart (services, live channels) the list stays as Stremio made it
    if (!groups.size || (groups.size === 1 && groups.has("other"))) { undo(list); return; }

    const last = rows.find((r) => r.last), id = seriesId(), wanted = id && qualities()[id];
    const open = chosen !== undefined ? chosen : wanted && groups.has(wanted) ? wanted : null;
    list.toggleAttribute("data-void-sources", true);
    list.querySelectorAll<HTMLElement>(":scope > .void-quality").forEach((b) => { if (!groups.has(b.dataset.quality as Quality)) b.remove(); });
    let line = 1, turn = 1; // line of the grid, and turn with the Tab key
    for (const [quality, members] of groups) {
        const button = list.querySelector<HTMLElement>(`:scope > [data-quality="${quality}"]`) ?? newButton(quality), opened = quality === open;
        write(button, quality, members.map((m) => m.source));
        set(button, "aria-expanded", String(opened));
        // An open button has the lines of its sources, and stays in sight only over them
        place(button, turn++, line, opened ? members.length : 1);
        if (!button.isConnected) list.append(button); // after what is Stremio's
        members.forEach(({ row }, i) => {
            if (opened) place(row, turn++, line + i);
            row.toggleAttribute("data-void-closed", !opened);
            row.toggleAttribute("data-void-first", opened && i === 0);
        });
        line += opened ? members.length : 1;
    }
    // Stremio's button for more addons, which is in the same column
    for (const other of list.children) if (other.tagName !== "SECTION" && !other.classList.contains("void-quality")) place(other as HTMLElement, turn++, line++);
    if (last && !shown && last.source.quality === open) {
        shown = true;
        last.row.scrollIntoView({ block: "center" });
    }
}

const set = (e: HTMLElement, name: string, value: string) => { if (e.getAttribute(name) !== value) e.setAttribute(name, value); };
const place = (e: HTMLElement, turn: number, line: number, lines = 1) => {
    const now = `${turn}/${line}/${lines}`;
    if (e.dataset.voidLine === now) return;
    e.dataset.voidLine = now;
    e.style.order = String(turn);
    e.style.gridRow = `${line} / span ${lines}`;
};

function newButton(quality: Quality): HTMLElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "void-quality";
    button.dataset.quality = quality;
    button.addEventListener("click", () => {
        const opening = button.getAttribute("aria-expanded") !== "true";
        chosen = opening ? quality : null;
        remember(chosen);
        update();
        // The button may be held at the top, so what says where the list is now is its first source
        const first = opening && button.parentElement!.querySelector<HTMLElement>("[data-void-first]");
        if (first) first.scrollIntoView({ block: "start" });
        else button.scrollIntoView({ block: "nearest" });
    });
    return button;
}

function write(button: HTMLElement, quality: Quality, sources: Source[]): void {
    const tx = sourceTexts(), most = Math.max(...sources.map((s) => s.seeds ?? 0));
    const count = sources.length === 1 ? tx.one : tx.many.replace("{n}", String(sources.length));
    const many = most ? `${count}, ${tx.most.replace("{n}", most.toLocaleString())}` : count;
    const text = [label(quality), many].join("|");
    if (button.dataset.text === text) return;
    button.dataset.text = text;
    button.replaceChildren(el("b", "", label(quality)), el("span", "void-many", many));
}

function undo(list: HTMLElement): void {
    if (!list.hasAttribute("data-void-sources") && !list.querySelector(".void-facts")) return;
    list.removeAttribute("data-void-sources");
    list.querySelectorAll(":scope > .void-quality").forEach((b) => b.remove());
    for (const e of list.querySelectorAll<HTMLElement>(':scope > *, :scope > section > [class*="stream-"]')) {
        for (const name of ["grid-row", "order"]) e.style.removeProperty(name);
        for (const name of ["data-void-line", "data-void-closed", "data-void-first"]) e.removeAttribute(name);
        clean(e);
        known.delete(e);
    }
}

function update(): void {
    // The page without what comes after the title and the episode
    const now = location.hash.split("?")[0];
    if (now !== page) { page = now; chosen = undefined; shown = false; }
    mine = myLanguages();
    lists().forEach(arrange);
}

function schedule(): void {
    timer ??= window.setTimeout(() => { timer = null; if (currentLook().sources && isDetails()) update(); }, WAIT);
}

/** Only watches the pages that have sources. */
function watch(): void {
    const needed = currentLook().sources && isDetails();
    if (needed && !observer) {
        observer = new MutationObserver(schedule);
        observer.observe(document.body, { childList: true, characterData: true, subtree: true, attributeFilter: ["data-last-used"] });
    } else if (!needed && observer) {
        observer.disconnect();
        observer = null;
    }
    if (needed) schedule();
    else if (!currentLook().sources) lists().forEach(undo);
}

export function setupSources(): void {
    const style = el("style", "", SOURCES_STYLE);
    style.id = "voidSources";
    document.head.append(style);
    watch();
    window.addEventListener("hashchange", watch);
    onLook(watch);
    onLanguage(() => { lists().forEach(undo); watch(); });
}
