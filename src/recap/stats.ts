// SPDX-License-Identifier: GPL-3.0-only
// The year in numbers. Stremio keeps the total time of each title, without dates. So the totals are
// written down when a year starts, and the year is the difference. For a year with nothing written
// down (the one in which the app was installed), it counts the titles last seen in it: that can
// include time from before, and the screen says so. Pure, for the tests.
import type { LibraryTitle } from "./library";

export interface Title { id: string; name: string; type: string; poster: string; minutes: number }
export interface Year {
    year: number;
    /** False when time from other years may be in it. */
    exact: boolean;
    /** Time the counting began, when it was well after January 1st. */
    since: number;
    minutes: number;
    movies: number;
    series: number;
    top: Title[];
}
export interface Saved {
    uid: string;
    /** Totals when `year` began for this app. */
    base: { year: number; at: number; exact: boolean; totals: Record<string, number> };
    past: Year[];
}

const TOP = 20; // the screen shows 5; the others help with the genres
const MIN = 60_000;
const LATE = 7 * 24 * 3600_000;

export function yearOf(items: LibraryTitle[], base: Saved["base"]): Year {
    const start = new Date(base.year, 0, 1).getTime(), end = new Date(base.year + 1, 0, 1).getTime();
    const seen = items
        .filter((i) => i.type === "movie" || i.type === "series")
        .map((i) => ({ i, time: base.exact ? i.total - (base.totals[i.id] ?? 0) : i.lastWatched >= start && i.lastWatched < end ? i.total : 0 }))
        .map(({ i, time }): Title => ({ id: i.id, name: i.name, type: i.type, poster: i.poster, minutes: Math.round(time / MIN) }))
        .filter((t) => t.minutes >= 5) // opened by mistake, or only a look
        .sort((a, b) => b.minutes - a.minutes);
    return {
        year: base.year, exact: base.exact, since: base.exact && base.at - start > LATE ? base.at : 0,
        minutes: seen.reduce((n, t) => n + t.minutes, 0),
        movies: seen.filter((t) => t.type === "movie").length,
        series: seen.filter((t) => t.type === "series").length,
        top: seen.slice(0, TOP),
    };
}

const totalsOf = (items: LibraryTitle[]) => Object.fromEntries(items.filter((i) => i.total > 0).map((i) => [i.id, i.total]));

/** Call when the app opens. Returns what to save, or null when nothing changed. */
export function turnOfYear(saved: Saved | null, items: LibraryTitle[], uid: string, now: number): Saved | null {
    const year = new Date(now).getFullYear();
    if (saved?.uid !== uid) return { uid, base: { year, at: now, exact: false, totals: {} }, past: [] };
    if (saved.base.year >= year) return null;
    const ended = yearOf(items, saved.base);
    return {
        uid, base: { year, at: now, exact: true, totals: totalsOf(items) },
        past: [...(ended.minutes ? [ended] : []), ...saved.past].slice(0, 5),
    };
}

/** The genres with the most time, given those of each title. */
export function topGenres(top: Title[], genres: Map<string, string[]>): string[] {
    const time = new Map<string, number>();
    for (const t of top) for (const g of genres.get(t.id) ?? []) time.set(g, (time.get(g) ?? 0) + t.minutes);
    return [...time].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g);
}
