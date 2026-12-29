// SPDX-License-Identifier: GPL-3.0-only
// Everything the app writes on Stremio's page follows the language chosen in Stremio (Settings >
// Interface), so the two never mix. The Discord card is another matter: other people read it, and
// it keeps its own option.
import { resolveLang, type Lang } from "../discord-card/texts";

/** Codes that older versions of Stremio saved. */
const OLD: Record<string, Lang> = { por: "pt-BR", eng: "en", spa: "es", fre: "fr", deu: "de", ita: "it", jpn: "ja" };
export const fromStremio = (code: unknown): Lang => (typeof code === "string" ? OLD[code.toLowerCase()] ?? resolveLang(code) : "en");

const callbacks: (() => void)[] = [];
const parts = new Map<HTMLElement, () => HTMLElement>();

/** Called after the language changes. */
export const onLanguage = (callback: () => void): void => { callbacks.push(callback); };

/** A piece of the page that is made again in the new language. */
export function localized(create: () => HTMLElement): HTMLElement {
    for (const el of parts.keys()) if (!el.isConnected) parts.delete(el); // of a page that was closed
    const el = create();
    // It is only on the page after the caller adds it
    queueMicrotask(() => parts.set(el, create));
    return el;
}

export function languageChanged(): void {
    for (const [el, create] of [...parts]) {
        parts.delete(el);
        if (!el.isConnected) continue;
        const next = create();
        el.replaceWith(next);
        parts.set(next, create);
    }
    for (const callback of callbacks) callback();
}
