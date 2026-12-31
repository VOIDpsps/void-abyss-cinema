// SPDX-License-Identifier: GPL-3.0-only
// Where intros, recaps and credits are (port of skip.go from StremioRPC). The times come from open
// community databases: TheIntroDB for series (IMDb ids) and AniSkip for anime (MyAnimeList ids;
// Kitsu ids are converted through Kitsu's API). Runs in the main process.
import { fetchJson, type Fetch } from "../discord-card/web";

export type SegmentType = "recap" | "intro" | "credits";

/** Milliseconds. end 0 = until the end of the video. */
export interface Segment {
    type: SegmentType;
    start: number;
    end: number;
    /** Duration of the video the times were taken from (0 = unknown). */
    length?: number;
}

export interface Episode {
    id: string;
    season: number;
    episode: number;
    durationMs: number;
}

const MAX_DRIFT = 20_000; // times taken from a cut whose length differs more than this are not used
const HOUR = 3600_000;
const INTRO_DB = "https://api.theintrodb.org/v4";
const ANI_SKIP = "https://api.aniskip.com/v2";
const KITSU = "https://kitsu.io/api/edge";

/** Keeps one segment per type, from the video closest in length to this one, and drops impossible ones. */
export function pickSegments(all: Segment[], duration: number): Segment[] {
    const drift = (s: Segment) => (s.length && duration ? Math.abs(s.length - duration) : 0);
    const usable = all.filter((s) =>
        Number.isFinite(s.start) && Number.isFinite(s.end) && s.start >= 0 &&
        (s.end === 0 ? s.type === "credits" : s.end > s.start) &&
        (s.type === "credits" || s.end - s.start <= 600_000) &&
        (!duration || s.start < duration) &&
        drift(s) <= MAX_DRIFT);
    return (["recap", "intro", "credits"] as const).flatMap((type) =>
        usable.filter((s) => s.type === type).sort((a, b) => drift(a) - drift(b)).slice(0, 1));
}

/** Which database covers this episode; null = none. */
export function sourceOf(e: Episode): { source: "tt" | "mal" | "kitsu"; id: string } | null {
    if (!Number.isInteger(e.episode) || e.episode <= 0) return null;
    if (/^tt\d{1,10}$/.test(e.id)) return Number.isInteger(e.season) && e.season > 0 ? { source: "tt", id: e.id } : null;
    const m = /^(mal|kitsu):(\d{1,10})(?::|$)/.exec(e.id);
    return m ? { source: m[1] as "mal" | "kitsu", id: m[2] } : null;
}

export class SegmentFinder {
    private cache = new Map<string, { at: number; found: Promise<Segment[] | null> }>();

    constructor(private readonly fetchImpl: Fetch, private readonly userAgent: string) {}

    /** Never fails: no answer means nothing to skip. */
    async find(e: Episode): Promise<Segment[]> {
        const ref = sourceOf(e);
        if (!ref) return [];
        const key = `${ref.source}/${ref.id}/${ref.source === "tt" ? e.season : 0}/${e.episode}`;
        let hit = this.cache.get(key);
        if (!hit || Date.now() - hit.at > 6 * HOUR) {
            hit = { at: Date.now(), found: this.fetch(ref, e).catch(() => null) };
            if (this.cache.size >= 200) this.cache.delete(this.cache.keys().next().value!);
            this.cache.set(key, hit);
        }
        const found = await hit.found;
        if (!found && this.cache.get(key) === hit) this.cache.delete(key); // failed: ask again next time
        return pickSegments(found ?? [], e.durationMs);
    }

    /** The credits of a movie, in all their pieces. Also never fails. */
    async movie(id: string): Promise<Segment[]> {
        if (!/^tt\d{1,10}$/.test(id)) return [];
        const r = await this.get(`${INTRO_DB}/media?${new URLSearchParams({ imdb_id: id })}`).catch(() => null);
        return (Array.isArray(r?.credits) ? r.credits : [])
            .map((s: any) => ({ type: "credits" as const, start: Number(s?.start_ms) || 0, end: Number(s?.end_ms) || 0 }))
            .filter((s: Segment) => s.start > 0 && (s.end === 0 || s.end > s.start));
    }

    private async fetch(ref: { source: string; id: string }, e: Episode): Promise<Segment[]> {
        if (ref.source === "tt") return this.introDb(ref.id, e);
        const mal = ref.source === "kitsu" ? await this.malFromKitsu(ref.id) : ref.id;
        return mal ? this.aniSkip(mal, e.episode) : [];
    }

    /** null = the database does not have it. */
    private async get(url: string): Promise<any> {
        try {
            return await fetchJson(this.fetchImpl, url, { redirect: "follow", headers: { "User-Agent": this.userAgent } }, 1 << 20);
        } catch (err) {
            if (/^HTTP (404|204)$/.test((err as Error).message)) return null;
            throw err;
        }
    }

    private async introDb(id: string, e: Episode): Promise<Segment[]> {
        const r = await this.get(`${INTRO_DB}/media?${new URLSearchParams({ imdb_id: id, season: String(e.season), episode: String(e.episode) })}`);
        const spans = (type: SegmentType): Segment[] =>
            (Array.isArray(r?.[type]) ? r[type] : [])
                // Credits with an unknown start could cut the episode short
                .filter((s: any) => typeof s?.start_ms === "number" || type !== "credits")
                .map((s: any) => ({ type, start: s?.start_ms ?? 0, end: s?.end_ms ?? 0 }));
        return [...spans("intro"), ...spans("recap"), ...spans("credits")];
    }

    private async malFromKitsu(id: string): Promise<string> {
        const r = await this.get(`${KITSU}/anime/${id}/mappings?${new URLSearchParams({ "filter[externalSite]": "myanimelist/anime" })}`);
        const mal = r?.data?.[0]?.attributes?.externalId;
        return typeof mal === "string" && /^\d{1,10}$/.test(mal) ? mal : "";
    }

    private async aniSkip(mal: string, episode: number): Promise<Segment[]> {
        // episodeLength=0 returns every known version; pickSegments chooses
        const q = new URLSearchParams({ episodeLength: "0" });
        for (const t of ["op", "ed", "mixed-op", "mixed-ed", "recap"]) q.append("types[]", t);
        const r = await this.get(`${ANI_SKIP}/skip-times/${mal}/${episode}?${q}`);
        // "mixed-*" (the opening plays over the story) is left out: skipping it would skip part of the episode
        const types: Record<string, SegmentType> = { op: "intro", ed: "credits", recap: "recap" };
        return (Array.isArray(r?.results) ? r.results : []).flatMap((x: any) =>
            Object.hasOwn(types, x?.skipType)
                ? [{ type: types[x.skipType], start: Number(x.interval?.startTime) * 1000, end: Number(x.interval?.endTime) * 1000, length: Number(x.episodeLength) * 1000 || 0 }]
                : []);
    }
}
