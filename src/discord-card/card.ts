// SPDX-License-Identifier: GPL-3.0-only
// What the Discord card shows (port of presence.go and security.go from StremioRPC). No I/O here.
import { FORK } from "../fork/identity";
import type { Activity } from "./discord";
import type { CardSettings } from "./settings";
import { CARD_TEXTS, type CardTexts, type Lang } from "./texts";

/** What is on screen, sent by the page (or built from another device's library entry). */
export interface CardState {
    route: "player" | "detail" | "menu";
    type: string;
    id: string;
    videoId: string;
    name: string;
    poster: string;
    year: string;
    runtime: string; // "121 min": used while the player reports no duration
    season: number;
    episode: number;
    episodeName: string;
    seasonEpisodes: number;
    timeMs: number;
    durationMs: number;
    paused: boolean;
    /** The video has not started yet: the position is not known. */
    loading: boolean;
    /** Playing in VLC, mpv or PotPlayer. */
    external: boolean;
}

export const EMPTY_STATE: CardState = {
    route: "menu", type: "", id: "", videoId: "", name: "", poster: "", year: "", runtime: "",
    season: 0, episode: 0, episodeName: "", seasonEpisodes: 0,
    timeMs: 0, durationMs: 0, paused: false, loading: false, external: false,
};

const CARD_ICONS = "https://raw.githubusercontent.com/VOIDpsps/stremio-discord-rpc/main/assets/card/";
export const IMAGES = {
    logo: "https://raw.githubusercontent.com/VOIDpsps/void-abyss-cinema/main/images/icon.png", // ours: Stremio's logo is not to be used without asking
    playing: `${CARD_ICONS}playing.png`,
    paused: `${CARD_ICONS}paused.png`,
    menu: `${CARD_ICONS}menu.png`,
    device: `${CARD_ICONS}device.png`,
    private: `${CARD_ICONS}private.png`,
} as const;

const WATCHING = 3;
const SHOW_NAME = 0; // member list line: app name
const SHOW_DETAILS = 2; // member list line: title

// ---------------------------------------------------------------------------
// Cleaning: titles, links and ids come from the page and from addons.
// ---------------------------------------------------------------------------

/** Removes control, bidi and zero-width characters and caps the length. */
export function cleanText(v: unknown): string {
    if (typeof v !== "string") return "";
    const s = v
        .slice(0, 4096)
        .replace(/[\t\r\n]/g, " ")
        .replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069\u200B-\u200D\u2060\uFEFF]/gu, "");
    return [...s].slice(0, 512).join("").split(/\s+/).filter(Boolean).join(" ");
}

export function cleanId(v: unknown): string {
    return typeof v === "string" && /^[\w.-]{1,64}(:[\w.-]{1,64}){0,3}$/.test(v) ? v : "";
}

/** Only plain https links short enough for Discord. */
export function cleanImage(v: unknown): string {
    if (typeof v !== "string" || !v || v.length > 256 || /[\s"'<>\\]/.test(v)) return "";
    try {
        const u = new URL(v);
        return u.protocol === "https:" && u.hostname && !u.username && !u.password ? v : "";
    } catch {
        return "";
    }
}

export function sanitizeState(raw: unknown): CardState {
    const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const int = (v: unknown, max: number) => (Number.isInteger(v) && (v as number) > 0 && (v as number) <= max ? (v as number) : 0);
    const ms = (v: unknown) => (typeof v === "number" && v > 0 && v <= 7 * 24 * 3600_000 ? v : 0);
    return {
        route: r.route === "player" || r.route === "detail" ? r.route : "menu",
        type: typeof r.type === "string" && /^[a-z]{1,16}$/.test(r.type) ? r.type : "",
        id: cleanId(r.id),
        videoId: cleanId(r.videoId),
        name: cleanText(r.name),
        poster: cleanImage(r.poster),
        year: cleanText(r.year),
        runtime: cleanText(r.runtime),
        season: int(r.season, 1000),
        episode: int(r.episode, 100_000),
        episodeName: cleanText(r.episodeName),
        seasonEpisodes: int(r.seasonEpisodes, 100_000),
        timeMs: ms(r.timeMs),
        durationMs: ms(r.durationMs),
        paused: r.paused === true,
        loading: r.loading === true,
        external: r.external === true,
    };
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

/** 44:20 or 2:39:00 */
export function clock(ms: number): string {
    const s = Math.floor(ms / 1000);
    const two = (n: number) => String(n).padStart(2, "0");
    return s >= 3600
        ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
        : `${Math.floor(s / 60)}:${two(s % 60)}`;
}

/** "121 min", "2h 1min", "1h", "45m" or a number of minutes, in milliseconds; 0 when unknown. */
export function parseRuntime(text: string): number {
    const m = /^\s*(?:(\d{1,2})\s*h(?:ours?|rs?)?)?\s*(?:(\d{1,3})\s*(?:m(?:in(?:utes?|s)?)?)?)?\s*$/i.exec(text);
    const minutes = m ? Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0) : 0;
    return minutes > 0 && minutes <= 24 * 60 ? minutes * 60_000 : 0;
}

/** Fills a template in one pass (values are never expanded again) and tidies what empty values leave. */
function render(template: string, vars: Record<string, string | number>): string {
    return template
        .replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] || ""))
        .replace(/^[\s·:|–—-]+|[\s·:|–—-]+$/g, "");
}

/** Discord takes 2 to `max` characters. */
function fit(text: string, max: number, fallback = ""): string {
    const s = text.trim().length > 0 ? text.trim() : fallback;
    if (!s) return "";
    const chars = [...s];
    if (chars.length < 2) return `${s}\u2800`; // a blank that is not whitespace, so it is not trimmed away
    return chars.length > max ? `${chars.slice(0, max - 1).join("").trim()}…` : s;
}

const button = (label: string, url: string) => ({ label: fit(label, 32, "Stremio"), url });

const ANIME_SITES: Record<string, [name: string, url: string]> = {
    kitsu: ["Kitsu", "https://kitsu.app/anime/"],
    mal: ["MyAnimeList", "https://myanimelist.net/anime/"],
    anilist: ["AniList", "https://anilist.co/anime/"],
    anidb: ["AniDB", "https://anidb.net/anime/"],
};

function infoLink(id: string): { site: string; url: string } | null {
    if (/^tt\d{1,10}$/.test(id)) return { site: "", url: `https://www.imdb.com/title/${id}/` };
    const [prefix, number] = id.split(":");
    const site = Object.hasOwn(ANIME_SITES, prefix) ? ANIME_SITES[prefix] : null;
    return site && /^\d{1,10}$/.test(number ?? "") ? { site: site[0], url: site[1] + number } : null;
}

function stremioLink(s: CardState): string {
    if (!s.type || !s.id) return "";
    const parts = [s.type, s.id, ...(s.videoId && s.videoId !== s.id ? [s.videoId] : [])];
    const url = `https://web.stremio.com/#/detail/${parts.map(encodeURIComponent).join("/")}`;
    return url.length <= 512 ? url : "";
}

/** Season and episode from ids such as tt0903747:1:2 or kitsu:7442:5, when nothing better is known. */
export function episodeFromId(videoId: string): { season: number; episode: number } | null {
    const p = videoId.split(":");
    if (p.length !== 3 || !/^\d{1,5}$/.test(p[2])) return null;
    if (p[0].startsWith("tt") && /^\d{1,4}$/.test(p[1])) return { season: Number(p[1]), episode: Number(p[2]) };
    return Object.hasOwn(ANIME_SITES, p[0]) ? { season: 0, episode: Number(p[2]) } : null;
}

function isBlocked(cfg: CardSettings, id: string, name: string): boolean {
    const lowerName = name.toLowerCase();
    return cfg.blocklist.some((entry) => {
        const b = entry.toLowerCase();
        if (b === id.toLowerCase() || (b.includes(":") && id.toLowerCase().startsWith(`${b}:`))) return true;
        const looksLikeId = /^tt\d+$/.test(b) || Object.hasOwn(ANIME_SITES, b.split(":")[0]) && b.includes(":");
        return !looksLikeId && lowerName.includes(b);
    });
}

// ---------------------------------------------------------------------------
// The card
// ---------------------------------------------------------------------------

/** What has to be remembered between updates, so that clocks do not jump. */
export class Tracker {
    private key = "";
    private wasPaused = false;
    private start = 0;
    private longest = 0;
    pausedSince = 0;
    menuSince = 0;
    watched = false;

    constructor(public openedAt: number) {}

    /** Notes the playback state and returns the duration to show (0 = unknown). */
    playback(s: CardState, now: number): number {
        const key = `${s.type}/${s.id}/${s.videoId}`;
        if (key !== this.key) {
            this.key = key;
            this.longest = this.start = this.pausedSince = 0;
        }
        this.menuSince = 0;
        this.watched = true;
        if (s.paused !== this.wasPaused) {
            this.wasPaused = s.paused;
            this.start = 0; // exact position right away
        }
        this.pausedSince = s.paused ? this.pausedSince || now : 0;
        this.longest = Math.max(this.longest, s.durationMs);
        const duration = s.durationMs || this.longest || parseRuntime(s.runtime);
        return duration && Math.max(duration, s.timeMs);
    }

    /** Start of the progress bar; kept while the position agrees with it (3 s), so nothing is re-sent. */
    playingSince(s: CardState, now: number): number {
        const start = Math.round(now - s.timeMs);
        if (!this.start || Math.abs(start - this.start) >= 3000) this.start = start;
        return this.start;
    }

    leftPlayer(): void {
        this.key = "";
        this.start = this.pausedSince = 0;
        this.wasPaused = false;
    }
}

export interface CardContext {
    cfg: CardSettings;
    lang: Lang;
    tracker: Tracker;
    now: number;
}

/** The card for something playing here or on another device; null = show nothing. */
export function playerCard(s: CardState, ctx: CardContext, otherDevice = false): Activity | null {
    const { cfg, tracker, now } = ctx;
    const tx = CARD_TEXTS[ctx.lang];
    const duration = tracker.playback(s, now);

    const blocked = isBlocked(cfg, s.id, s.name);
    if (!cfg.privacy && blocked && cfg.blockMode === "hide") return null;
    if (cfg.privacy || blocked || cfg.hideTypes.includes(s.type)) return privateCard(s.paused, tx, tracker);

    const name = s.name || "Stremio";
    const link = stremioLink(s);
    const info = infoLink(s.id);
    const card: Activity = {
        type: WATCHING,
        status_display_type: SHOW_DETAILS,
        details: fit(name, 128, "Stremio"),
        instance: false,
        assets: {
            large_image: s.poster || IMAGES.logo,
            large_text: fit(s.year ? `${name} (${s.year})` : name, 128),
            small_image: otherDevice ? IMAGES.device : IMAGES.playing,
            small_text: otherDevice ? tx.otherDevice : tx.playing,
        },
    };

    let line = s.type === "series" ? episodeLine(s, tx) : s.year;
    if (s.type === "series" && s.episode > 0 && s.seasonEpisodes >= s.episode) {
        // Discord writes it as "(3 of 13)", in its own language
        card.party = { id: `stremio:${s.videoId || s.id}`, size: [s.episode, s.seasonEpisodes] };
    }

    if (s.paused) {
        const vars = { position: clock(s.timeMs), duration: clock(duration) };
        const at = s.timeMs < 1000 ? tx.pausedShort : render(duration ? tx.paused : tx.pausedAt, vars);
        line = line ? `${at} · ${line}` : at;
        card.assets!.small_image = IMAGES.paused;
        card.assets!.small_text = at;
        card.timestamps = { start: tracker.pausedSince }; // counts the time since the pause
    } else if (!s.loading) {
        const start = tracker.playingSince(s, now);
        card.timestamps = duration > s.timeMs ? { start, end: Math.round(start + duration) } : { start };
    }

    const state = fit(line, 128);
    if (state) card.state = state;
    if (info) card.details_url = info.url;
    if (link) {
        card.state_url = link;
        card.assets!.large_url = link;
    }
    const buttons = [
        ...(info ? [button(info.site ? render(tx.buttonAnime, { site: info.site }) : tx.buttonInfo, info.url)] : []),
        ...(link ? [button(tx.buttonStremio, link)] : []),
    ];
    if (buttons.length) card.buttons = buttons;
    return card;
}

function episodeLine(s: CardState, tx: CardTexts): string {
    if (!s.season && !s.episode) return s.episodeName;
    return render(s.season ? tx.stateSeries : tx.stateAnime, {
        season: s.season, episode: s.episode, episode_name: s.episodeName,
    });
}

/** Nothing that identifies the title, not even the position. */
function privateCard(paused: boolean, tx: CardTexts, tracker: Tracker): Activity {
    return {
        type: WATCHING,
        status_display_type: SHOW_NAME,
        details: tx.privacy,
        instance: false,
        timestamps: { start: tracker.openedAt },
        assets: {
            large_image: IMAGES.logo,
            large_text: FORK.NAME,
            small_image: paused ? IMAGES.paused : IMAGES.private,
            small_text: paused ? tx.pausedShort : "Stremio",
        },
    };
}

/** The card for any screen other than the player; null = show nothing. */
export function menuCard(s: CardState, ctx: CardContext): Activity | null {
    const { cfg, tracker, now } = ctx;
    const tx = CARD_TEXTS[ctx.lang];
    tracker.leftPlayer();
    tracker.menuSince ||= now;
    if (!cfg.showInMenu) return null;

    const card: Activity = {
        type: WATCHING,
        status_display_type: SHOW_NAME,
        details: tx.menuDetails,
        state: tx.menuState,
        instance: false,
        // Since the app opened or, after watching something, since the player was left
        timestamps: { start: tracker.watched ? tracker.menuSince : tracker.openedAt },
        assets: { large_image: IMAGES.logo, large_text: FORK.NAME },
    };
    if (s.route === "detail" && s.name && !cfg.privacy && !cfg.hideTypes.includes(s.type) && !isBlocked(cfg, s.id, s.name)) {
        const link = stremioLink({ ...s, videoId: "" });
        card.details = tx.detailPage;
        card.state = fit(s.name, 128);
        card.assets = {
            large_image: s.poster || IMAGES.logo,
            large_text: fit(s.name, 128),
            ...(link ? { large_url: link } : {}),
            small_image: IMAGES.menu,
            small_text: "Stremio",
        };
    }
    return card;
}
