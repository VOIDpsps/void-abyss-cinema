// SPDX-License-Identifier: GPL-3.0-only
// The line under each cover, from what Stremio already has in memory: no request is made.
export interface InfoTexts { left: string; season: string; episode: string }

const text = (v: unknown): string => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");

/** "tt0903747:2:3" -> season 2, episode 3; "kitsu:7442:5" -> episode 5; anything else -> null */
export function episodeOf(videoId: unknown): { season: number; episode: number } | null {
    const parts = text(videoId).split(":");
    const imdb = /^tt\d+$/.test(parts[0]);
    if (!imdb && !(/^[a-z]+$/.test(parts[0]) && /^\d+$/.test(parts[1] ?? ""))) return null;
    const numbers = parts.slice(imdb ? 1 : 2).map(Number);
    if (!numbers.length || numbers.length > 2 || numbers.some((n) => !Number.isInteger(n) || n < 0)) return null;
    return numbers.length === 1 ? { season: 0, episode: numbers[0] } : { season: numbers[0], episode: numbers[1] };
}

/** Continue Watching: "S2 E3, 22 min left". Times are in milliseconds. */
export function watchingInfo(item: any, tx: InfoTexts): string {
    const state = item?.state ?? {};
    const out: string[] = [];
    const ep = item?.type === "movie" ? null : episodeOf(state.videoId ?? state.video_id);
    if (ep) out.push(`${ep.season ? `${tx.season}${ep.season} ` : ""}${tx.episode}${ep.episode}`);
    const left = Math.ceil((Number(state.duration) - Number(state.timeOffset)) / 60_000);
    if (Number(state.timeOffset) > 0 && left > 0) out.push(tx.left.replace("{n}", String(left)));
    return out.join(", ");
}

/** The other rows: "2026, 7.7". */
export function titleInfo(item: any): string {
    const links: any[] = Array.isArray(item?.links) ? item.links : [];
    const rating = text(item?.imdbRating) || text(links.find((l) => l?.category === "imdb")?.name);
    return [text(item?.releaseInfo).replace(/[–-]$/, ""), /^\d/.test(rating) ? `★ ${rating}` : ""].filter(Boolean).join("  ");
}
