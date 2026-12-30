// SPDX-License-Identifier: GPL-3.0-only
// Which episodes to tell about, out of the list Stremio keeps ("notifications" in its core): episodes
// that came out after the last one watched, of the series in the library. Pure, for the tests.
import { episodeOf } from "../look/info";

export interface NewEpisode { series: string; name: string; video: string; label: string }
/** What was already told, for one account. */
export interface Told { uid: string; /** When it was turned on. */ since: number; videos: string[] }

const MAX_TOLD = 2000;
const DAY = 24 * 3600_000;

/**
 * `told` null, or of another account: nothing is new yet, it only starts from here. What came out
 * before that never is, even when Stremio's list only arrives later (no connection the first time).
 */
export function newEpisodes(notifications: any, names: Map<string, string>, told: Told | null, uid: string, now: number): { news: NewEpisode[]; told: Told } {
    const out: NewEpisode[] = [];
    const starting = told?.uid !== uid;
    const since = starting ? now : told!.since;
    const known = new Set(starting ? [] : told!.videos);
    const items = notifications?.items && typeof notifications.items === "object" ? notifications.items : {};
    for (const [series, list] of Object.entries<any>(items)) {
        for (const item of Array.isArray(list) ? list : Object.values(list ?? {}) as any[]) {
            const video = typeof item?.videoId === "string" ? item.videoId : "";
            const released = Date.parse(item?.videoReleased);
            if (!video || known.has(video) || !(released <= now)) continue;
            known.add(video);
            const name = names.get(series);
            if (starting || !name || released < since - DAY) continue;
            const ep = episodeOf(video);
            // Never the title of the episode: it can be a spoiler
            out.push({ series, name, video, label: ep ? `${ep.season ? `S${ep.season} ` : ""}E${ep.episode}` : "" });
        }
    }
    return { news: out, told: { uid, since, videos: [...known].slice(-MAX_TOLD) } };
}

export interface Notice { title: string; body: string; hash: string }

/** One notice for everything, however many there are. */
export function noticeOf(news: NewEpisode[], tx: { one: string; many: string; more: string }): Notice | null {
    if (!news.length) return null;
    const series = [...new Map(news.map((n) => [n.series, n.name]))];
    const first = news.filter((n) => n.series === series[0][0]);
    if (series.length === 1) {
        const labels = first.map((n) => n.label).filter(Boolean);
        return {
            title: series[0][1],
            body: first.length === 1 ? tx.one.replace("{ep}", labels[0] ?? "").replace(/\s+/g, " ").trim() : tx.many.replace("{n}", String(first.length)),
            hash: `#/detail/series/${encodeURIComponent(series[0][0])}`,
        };
    }
    const names = series.map(([, name]) => name);
    return {
        title: tx.many.replace("{n}", String(news.length)),
        body: names.slice(0, 3).join(", ") + (names.length > 3 ? ` ${tx.more.replace("{n}", String(names.length - 3))}` : ""),
        hash: "#/",
    };
}
