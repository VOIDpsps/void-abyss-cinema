// SPDX-License-Identifier: GPL-3.0-only
// Asks TMDB about a title: synopsis in the language of the person, cast and similar titles.
// Runs in the main process, only with a key the person typed. No Electron here, so it can be tested.
import { cleanText } from "../discord-card/card";
import { fetchJson, type Fetch } from "../discord-card/web";

export type Kind = "movie" | "series";
export interface Person { name: string; role: string; photo: string }
export interface Similar { tmdb: number; kind: Kind; name: string; year: string; poster: string }
/** Scenes with the credits of a movie. Empty: not known (series, or a movie that nobody has described yet). */
export type Scenes = "after" | "during" | "both" | "none" | "";
export interface TitleDetails { overview: string; cast: Person[]; similar: Similar[]; scenes: Scenes }

const API = "https://api.themoviedb.org/3";
const IMAGES = "https://image.tmdb.org/t/p";
const LANGUAGES: Record<string, string> = { "pt-BR": "pt-BR", en: "en-US", es: "es-ES", fr: "fr-FR", de: "de-DE", it: "it-IT", ja: "ja-JP" };
// The words people put in TMDB: "aftercreditsstinger" and "duringcreditsstinger"
const AFTER = 179430, DURING = 179431;
/** With fewer words than this, the movie is so little described that a missing one says nothing. */
const DESCRIBED = 3;
const HOUR = 3600_000;
const MAX = 8 << 20;

/** The short key (v3) or the long "read access token": TMDB gives both on the same page. */
export function validKey(key: unknown): key is string {
    return typeof key === "string" && (/^[0-9a-f]{32}$/i.test(key) || /^eyJ[\w-]{10,600}\.[\w-]{10,900}\.[\w-]{10,200}$/.test(key));
}

const image = (path: unknown, size: string): string => (typeof path === "string" && /^\/[\w-]{5,80}\.(jpg|png|webp)$/.test(path) ? `${IMAGES}/${size}${path}` : "");
const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const year = (date: unknown): string => /^\d{4}/.exec(String(date ?? ""))?.[0] ?? "";

function scenesOf(raw: any): Scenes {
    const words = list(raw?.keywords?.keywords).map((k) => k?.id); // series have them in another place
    const after = words.includes(AFTER), during = words.includes(DURING);
    return after && during ? "both" : after ? "after" : during ? "during" : words.length >= DESCRIBED ? "none" : "";
}

export function parseTitle(raw: any): TitleDetails {
    const cast = list(raw?.aggregate_credits?.cast ?? raw?.credits?.cast)
        .map((p) => ({ name: cleanText(p?.name), role: cleanText(p?.character ?? list(p?.roles)[0]?.character), photo: image(p?.profile_path, "w185") }))
        .filter((p) => p.name)
        .slice(0, 10);
    const similar = list(raw?.recommendations?.results)
        .filter((r) => Number.isInteger(r?.id) && r.id > 0 && !r.adult && (r.media_type === "movie" || r.media_type === "tv"))
        .map((r): Similar => ({
            tmdb: r.id,
            kind: r.media_type === "tv" ? "series" : "movie",
            name: cleanText(r.title ?? r.name),
            year: year(r.release_date ?? r.first_air_date),
            poster: image(r.poster_path, "w185"),
        }))
        .filter((r) => r.name && r.poster)
        .slice(0, 10);
    const overview = typeof raw?.overview === "string" ? raw.overview.replace(/\s+/g, " ").trim().slice(0, 2000) : "";
    return { overview, cast, similar, scenes: scenesOf(raw) };
}

export class Tmdb {
    #key = "";
    private readonly cache = new Map<string, { value: Promise<unknown>; at: number }>();

    constructor(private readonly fetchImpl: Fetch) {}

    get hasKey(): boolean {
        return this.#key !== "";
    }

    setKey(key: string): void {
        this.#key = key;
        this.cache.clear();
    }

    /** true, false (refused) or null (TMDB did not answer). */
    async check(key: string): Promise<boolean | null> {
        try {
            await this.request("/configuration", {}, key);
            return true;
        } catch (err) {
            return /HTTP 40[13]/.test(String(err)) ? false : null;
        }
    }

    async find(kind: unknown, id: unknown, lang: string): Promise<TitleDetails | null> {
        if (!this.#key || (kind !== "movie" && kind !== "series") || typeof id !== "string" || !/^tt\d{1,10}$/.test(id)) return null;
        const language = LANGUAGES[lang] ?? "en-US";
        const found = await this.get(`/find/${id}`, { external_source: "imdb_id", language });
        const tmdb = list(kind === "movie" ? found?.movie_results : found?.tv_results)[0]?.id;
        if (!Number.isInteger(tmdb)) return null;
        const [path, credits] = kind === "movie" ? ["movie", "keywords,credits"] : ["tv", "aggregate_credits"];
        return parseTitle(await this.get(`/${path}/${tmdb}`, { language, append_to_response: `${credits},recommendations` }));
    }

    /** Stremio opens titles by their IMDb ID. */
    async imdbOf(kind: unknown, tmdb: unknown): Promise<string | null> {
        if (!this.#key || (kind !== "movie" && kind !== "series") || !Number.isInteger(tmdb) || (tmdb as number) <= 0) return null;
        const ids = await this.get(`/${kind === "movie" ? "movie" : "tv"}/${tmdb}/external_ids`, {});
        return /^tt\d{1,10}$/.test(String(ids?.imdb_id)) ? ids.imdb_id : null;
    }

    private get(path: string, query: Record<string, string>): Promise<any> {
        const key = `${path}?${new URLSearchParams(query)}`;
        const hit = this.cache.get(key);
        if (hit && Date.now() - hit.at < 6 * HOUR) return hit.value;
        if (this.cache.size >= 200) this.cache.delete(this.cache.keys().next().value!);
        const value = this.request(path, query, this.#key);
        this.cache.set(key, { value, at: Date.now() });
        value.catch(() => this.cache.delete(key)); // a failure is not remembered
        return value;
    }

    private request(path: string, query: Record<string, string>, key: string): Promise<any> {
        const url = new URL(API + path);
        for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
        const headers: Record<string, string> = { Accept: "application/json" };
        if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
        else url.searchParams.set("api_key", key); // the short key has no other way
        return fetchJson(this.fetchImpl, url.href, { headers }, MAX);
    }
}
