// SPDX-License-Identifier: GPL-3.0-only
// Page side: writes down the totals when the year turns, and shows the year in a window.
import { ipcRenderer } from "electron";
import { createButton, createOptionRow } from "../components/ui-controls/uiControls";
import { forkLang } from "../look/texts";
import { drawPicture } from "./image";
import { libraryItems } from "./library";
import { topGenres, turnOfYear, yearOf, type Saved, type Title, type Year } from "./stats";
import { genreName, RECAP_TEXTS } from "./texts";

export const RECAP_KEY = "voidRecap"; // localStorage
const ID = "voidRecapWindow";
const SHOWN = 5;
const STYLE = `
#${ID}{position:fixed;inset:0;margin:auto;width:min(44rem,calc(100vw - 3rem));height:fit-content;max-height:calc(100vh - 3rem);overflow-y:auto;padding:2rem;border-radius:1.25rem;color:var(--foreground-color-primary);background:var(--modal-background-color);box-shadow:0 1.5rem 4rem var(--drop-shadow-color,rgba(0,0,0,.6))}
#${ID}:not([open]){display:none}
#${ID}::backdrop{background:rgba(0,0,0,.5)}
#${ID} header,#${ID} footer,#${ID} ol{overflow:visible}
#${ID} header{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap}
#${ID} h2{flex:1;font-size:1.75rem;font-weight:700;letter-spacing:-.02em}
#${ID} h3{margin:1.5rem 0 .75rem;font-size:1rem;font-weight:600}
#${ID} .big{display:flex;align-items:baseline;gap:.75rem;margin-top:1rem;font-size:1.1rem;font-weight:600}
#${ID} .big b{font-size:4.5rem;font-weight:800;line-height:1;letter-spacing:-.04em;color:var(--accent-background-color)}
#${ID} p{margin-top:.5rem;line-height:1.5;color:var(--foreground-color-secondary)}
#${ID} ol{display:flex;flex-direction:column;gap:.75rem;margin:0;padding:0;list-style:none}
#${ID} li{display:flex;align-items:center;gap:1rem}
#${ID} li img{width:2.75rem;height:4.1rem;flex:none;object-fit:cover;border-radius:.4rem;background:var(--overlay-color)}
#${ID} li b{display:block;font-weight:600}
#${ID} small{font-size:.875rem;line-height:1.45;color:var(--foreground-color-secondary)}
#${ID} .notes{display:block;margin-top:1.5rem}
#${ID} footer{display:flex;align-items:center;gap:.75rem;margin-top:1.25rem;flex-wrap:wrap}
#${ID} footer [role=status]{flex:1}
#${ID} button{padding:.7rem 1.4rem;border-radius:2rem;cursor:pointer;font-weight:600;color:inherit;background:var(--surface-background-color)}
#${ID} button.main,#${ID} button[aria-pressed=true]{color:var(--accent-foreground-color,#fff);background:var(--accent-background-color)}
#${ID} button:focus-visible{outline:2px solid var(--foreground-color-primary);outline-offset:2px}
`;

function saved(): Saved | null {
    try {
        const s = JSON.parse(localStorage.getItem(RECAP_KEY) ?? "null");
        return typeof s?.uid === "string" && Number.isInteger(s.base?.year) && s.base.totals && Array.isArray(s.past) ? s : null;
    } catch {
        return null;
    }
}

function account(): string {
    try {
        return JSON.parse(localStorage.getItem("profile") ?? "null")?.auth?.user?._id ?? "guest";
    } catch {
        return "guest";
    }
}

/** The library may still be on its way from the account: an empty one says nothing. */
function follow(): void {
    const items = libraryItems();
    if (!items.length) return;
    const next = turnOfYear(saved(), items, account(), Date.now());
    if (next) localStorage.setItem(RECAP_KEY, JSON.stringify(next));
}

export function setupRecap(): void {
    setTimeout(follow, 20_000);
    setInterval(follow, 3600_000); // the app can spend New Year's Eve in the tray
}

function years(): Year[] {
    follow();
    const s = saved();
    const base = s?.uid === account() ? s.base : { year: new Date().getFullYear(), at: Date.now(), exact: false, totals: {} };
    const now = yearOf(libraryItems(), base);
    const past = s?.uid === account() ? s.past : [];
    // In January, the year that people want to see is the one that ended
    return past.length && new Date().getMonth() === 0 ? [past[0], now, ...past.slice(1)] : [now, ...past];
}

/** Genres from Cinemeta, Stremio's own catalog. Without an answer the screen just goes without them. */
async function genresOf(top: Title[]): Promise<Map<string, string[]>> {
    const out = new Map<string, string[]>();
    await Promise.all(top.filter((t) => /^tt\d+$/.test(t.id)).map(async (t) => {
        try {
            const answer = await fetch(`https://v3-cinemeta.strem.io/meta/${t.type}/${t.id}.json`, { signal: AbortSignal.timeout(8000) });
            const list = (await answer.json())?.meta?.genres;
            if (Array.isArray(list)) out.set(t.id, list.filter((g) => typeof g === "string"));
        } catch { /* one less */ }
    }));
    return out;
}

const posterOf = (t: Title) => (/^https:\/\//.test(t.poster) ? t.poster : "");
/** Read first and drawn from here: a picture straight from another site would lock the canvas. */
async function picture(url: string): Promise<HTMLImageElement | null> {
    if (!url) return null;
    let local = "";
    try {
        local = URL.createObjectURL(await (await fetch(url, { signal: AbortSignal.timeout(8000) })).blob());
        const img = new Image();
        img.src = local;
        await img.decode();
        return img;
    } catch {
        return null;
    } finally {
        URL.revokeObjectURL(local);
    }
}

export function openRecap(): void {
    document.getElementById(ID)?.remove();
    const lang = forkLang();
    const tx = RECAP_TEXTS[lang];
    const all = years();
    const number = new Intl.NumberFormat(lang);
    const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = "", className = ""): HTMLElementTagNameMap[K] => {
        const e = document.createElement(tag);
        if (text) e.textContent = text;
        if (className) e.className = className;
        return e;
    };
    const button = (label: string, onClick: () => void, className = "") => {
        const b = el("button", label, className);
        b.type = "button";
        b.addEventListener("click", onClick);
        return b;
    };
    const time = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${number.format(Math.round(minutes / 60))} h`);
    const dialog = el("dialog");
    dialog.id = ID;
    dialog.setAttribute("aria-labelledby", `${ID}Title`);
    dialog.addEventListener("keydown", (e) => e.stopPropagation());
    dialog.addEventListener("close", () => dialog.remove());

    const render = (y: Year, focusYear = false) => {
        const style = el("style", STYLE);
        const header = el("header");
        const h = el("h2", tx.title.replace("{year}", String(y.year)));
        h.id = `${ID}Title`;
        header.append(h);
        if (all.length > 1) {
            for (const other of [...all].sort((a, b) => a.year - b.year)) {
                const b = button(String(other.year), () => render(other, true));
                b.setAttribute("aria-pressed", String(other === y));
                header.append(b);
            }
        }
        const footer = el("footer");
        const status = el("small");
        status.setAttribute("role", "status");
        const close = button(tx.close, () => dialog.close());
        const show = (...parts: Node[]) => {
            dialog.replaceChildren(style, header, ...parts, footer);
            (focusYear ? header.querySelector<HTMLElement>("[aria-pressed=true]") : dialog.querySelector<HTMLElement>(".main") ?? close)?.focus();
        };
        if (!y.minutes) {
            footer.append(status, close);
            return show(el("p", tx.empty.replaceAll("{year}", String(y.year))));
        }
        const hours = y.minutes >= 60;
        const bigText = number.format(hours ? Math.round(y.minutes / 60) : y.minutes), unit = hours ? tx.hours : tx.minutes;
        const big = el("div", "", "big");
        big.append(el("b", bigText), unit);
        const counts = [[y.movies, tx.movies], [y.series, tx.series]].filter(([n]) => n).map(([n, name]) => `${number.format(n as number)} ${name}`).join(", ");
        const days = Math.round(y.minutes / 1440);
        const line = [days > 1 ? tx.days.replace("{n}", number.format(days)) : "", counts].filter(Boolean).join(" · ");
        const genres = el("p");
        const top = y.top.slice(0, SHOWN);
        const list = el("ol");
        for (const t of top) {
            const li = el("li"), img = el("img"), words = el("div");
            img.alt = "";
            if (posterOf(t)) img.src = posterOf(t);
            words.append(el("b", t.name), el("small", time(t.minutes)));
            li.append(img, words);
            list.append(li);
        }
        const notes = [
            y.exact ? "" : tx.about.replaceAll("{year}", String(y.year)).replaceAll("{next}", String(y.year + 1)),
            y.since ? tx.since.replace("{date}", new Intl.DateTimeFormat(lang, { day: "numeric", month: "long" }).format(y.since)) : "",
            tx.privacy,
        ].filter(Boolean).join(" ");
        const share = async (how: "copy" | "save") => {
            try {
                const png = await drawPicture({
                    title: h.textContent!, big: bigText, unit, line, genres: genres.textContent ?? "", heading: tx.top,
                    top: await Promise.all(top.map(async (t) => ({ name: t.name, time: time(t.minutes), poster: await picture(posterOf(t)) }))),
                });
                const answer = await ipcRenderer.invoke("recap:image", how, y.year, png) as "copied" | "saved" | "cancelled" | "failed";
                status.textContent = answer === "cancelled" ? "" : tx[answer];
            } catch {
                status.textContent = tx.failed;
            }
        };
        footer.append(status, close, button(tx.copy, () => void share("copy")), button(tx.save, () => void share("save"), "main"));
        show(big, el("p", line), genres, el("h3", tx.top), list, el("small", notes, "notes"));
        void genresOf(y.top).then((found) => {
            const names = topGenres(y.top, found).map((g) => genreName(g, lang));
            if (names.length) genres.textContent = `${tx.genres}: ${names.join(", ")}`;
        });
    };
    document.body.append(dialog);
    render(all[0]);
    dialog.showModal();
    dialog.querySelector<HTMLElement>(".main")?.focus();
}

export function createRecapOption(): HTMLElement {
    const tx = RECAP_TEXTS[forkLang()];
    return createOptionRow({ label: tx.label, description: tx.desc, content: createButton({ id: "voidRecap-open", label: tx.open, onClick: openRecap }) });
}
