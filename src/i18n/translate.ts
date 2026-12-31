// SPDX-License-Identifier: GPL-3.0-only
// Translates the texts of the original by their English version, so its files stay as they are and
// what it adds later simply shows in English. Pure: used by the page, by the main process and by tests.
import type { Lang } from "../discord-card/texts";
import { DOWNLOADS } from "./downloads";
import { PLAYER, TRAY } from "./player";
import { SETTINGS, type Row } from "./settings";

const ORDER: Lang[] = ["pt-BR", "es", "fr", "de", "it", "ja"];
export const UI: Record<string, Row> = {
    ...DOWNLOADS,
    ...SETTINGS,
    ...PLAYER,
    ...TRAY,
    "Community Marketplace": SETTINGS.Marketplace,
};

const exact = new Map<string, Row>();
const patterns: { re: RegExp; row: Row }[] = [];
for (const [en, row] of Object.entries(UI)) {
    if (!/\{\d\}/.test(en)) {
        exact.set(en, row);
        continue;
    }
    const source = en.split(/\{\d\}/).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.{1,300}?)");
    patterns.push({ re: new RegExp(`^${source}$`), row });
}

let column = -1; // English

/** Returns true if the language changed. */
export function setLang(lang: Lang): boolean {
    const next = ORDER.indexOf(lang);
    const changed = next !== column;
    column = next;
    return changed;
}
export const isEnglish = (): boolean => column < 0;

/** Plain text; what is not known comes back unchanged. */
export function t(text: string): string {
    if (column < 0) return text;
    const key = text.replace(/\s+/g, " ").trim();
    if (!key || key.length > 600) return text;
    let out = exact.get(key)?.[column];
    if (out === undefined) {
        for (const { re, row } of patterns) {
            const m = re.exec(key);
            if (!m) continue;
            out = row[column].replace(/\{(\d)\}/g, (_, n) => m[Number(n) + 1]);
            break;
        }
    }
    // The spaces around it separate it from its neighbors
    return out === undefined ? text : (/^\s/.test(text) ? " " : "") + out + (/\s$/.test(text) ? " " : "");
}

/** Text with tags. Only whole, known texts: nothing from the page ends up in the HTML. */
export function tHtml(html: string): string | null {
    if (column < 0 || !html.includes("<")) return null;
    return exact.get(html.replace(/\s+/g, " ").trim())?.[column] ?? null;
}
