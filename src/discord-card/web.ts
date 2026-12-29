// SPDX-License-Identifier: GPL-3.0-only
// Network access of the card: the Stremio account API and Cinemeta.
import { cleanImage, cleanText, episodeFromId, type CardState } from "./card";

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** Reads JSON with a time limit and a size limit. Redirects are refused unless asked for. */
export async function fetchJson(fetchImpl: Fetch, url: string, init: RequestInit, maxBytes: number, timeoutMs = 10_000): Promise<any> {
    const res = await fetchImpl(url, { redirect: "error", ...init, cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(timeoutMs) });
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (const reader = res.body!.getReader(); ;) {
        const { done, value } = await reader.read();
        if (done) break;
        if ((size += value.length) > maxBytes) {
            await reader.cancel();
            throw new Error("response too large");
        }
        chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

interface Meta {
    name?: unknown;
    poster?: unknown;
    releaseInfo?: unknown;
    year?: unknown;
    runtime?: unknown;
    videos?: { id?: unknown; name?: unknown; title?: unknown; season?: unknown; episode?: unknown }[];
}

const HOUR = 3600_000;

/** Fills what the page or the library does not say (other devices only sync the title and the video id). */
export class Cinemeta {
    private cache = new Map<string, { meta: Meta | null; at: number }>();
    private loading = new Set<string>();

    constructor(private readonly fetchImpl: Fetch, private readonly onReady: () => void) {}

    enrich(s: CardState): CardState {
        const out = { ...s };
        const missing = !s.name || !s.poster || (!s.durationMs && !s.runtime) ||
            (s.type === "series" && (!s.episodeName || !s.seasonEpisodes));
        const meta = missing ? this.get(s.type, s.id) : null;
        if (meta) {
            out.name ||= cleanText(meta.name);
            out.poster ||= cleanImage(meta.poster);
            out.year ||= cleanText(String(meta.releaseInfo ?? meta.year ?? ""));
            out.runtime ||= cleanText(meta.runtime);
            const videos = Array.isArray(meta.videos) ? meta.videos : [];
            const video = s.type === "series" ? videos.find((v) => v?.id === s.videoId) : undefined;
            if (video) {
                out.episodeName ||= cleanText(video.name) || cleanText(video.title);
                out.season ||= Number(video.season) || 0;
                out.episode ||= Number(video.episode) || 0;
            }
            if (s.type === "series" && !out.seasonEpisodes && out.season) out.seasonEpisodes = countEpisodes(videos, out.season);
        }
        if (s.type === "series" && !out.season && !out.episode) Object.assign(out, episodeFromId(s.videoId));
        return out;
    }

    private get(type: string, id: string): Meta | null {
        if ((type !== "movie" && type !== "series") || !/^tt\d{1,10}$/.test(id)) return null;
        const key = `${type}/${id}`;
        const hit = this.cache.get(key);
        // Failed lookups are retried after 5 min, good ones kept for 6 h
        if (!hit || Date.now() - hit.at > (hit.meta ? 6 * HOUR : HOUR / 12)) void this.load(key);
        return hit?.meta ?? null;
    }

    private async load(key: string): Promise<void> {
        if (this.loading.has(key)) return;
        this.loading.add(key);
        let meta: Meta | null = null;
        try {
            const body = await fetchJson(this.fetchImpl, `https://v3-cinemeta.strem.io/meta/${key}.json`, { redirect: "follow" }, 16 << 20);
            if (body?.meta && typeof body.meta === "object") meta = body.meta;
        } catch {
            // Offline or not listed: the card goes without these details
        }
        if (this.cache.size >= 100) this.cache.delete(this.cache.keys().next().value!);
        this.cache.set(key, { meta, at: Date.now() });
        this.loading.delete(key);
        if (meta) this.onReady();
    }
}

export function countEpisodes(videos: { season?: unknown; episode?: unknown }[], season: number): number {
    return videos.filter((v) => Number(v?.season ?? 0) === season && Number(v?.episode) > 0).length;
}
