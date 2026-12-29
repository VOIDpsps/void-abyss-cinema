// SPDX-License-Identifier: GPL-3.0-only
// Turns what Stremio's core reports about the player into a CardState (port of collect.js).
import { EMPTY_STATE, type CardState } from "./card";
import { countEpisodes } from "./web";

const decode = (s: string | undefined): string => {
    try {
        return decodeURIComponent(s ?? "");
    } catch {
        return s ?? "";
    }
};

const text = (v: unknown): string => (typeof v === "string" || typeof v === "number" ? String(v) : "");

/** #/player/:stream/:streamTransportUrl/:metaTransportUrl/:type/:id/:videoId */
export function playerRoute(hash: string): { type: string; id: string; videoId: string } | null {
    const parts = hash.replace(/^#\/?/, "").split("?")[0].split("/");
    if (parts[0] !== "player") return null;
    return { type: decode(parts[4]), id: decode(parts[5]), videoId: decode(parts[6]) };
}

export interface PlayerInfo {
    state: CardState;
    /** The title's details are loaded: no need to ask again. */
    complete: boolean;
}

/**
 * Reads core.getState("player"). Returns null while the core still holds another video than the
 * one in the address (right after switching episodes).
 */
export function readPlayer(raw: any, hash: string): PlayerInfo | null {
    const route = playerRoute(hash);
    const metaPath = raw?.selected?.metaRequest?.path;
    const streamPath = raw?.selected?.streamRequest?.path;
    if (route?.videoId && streamPath?.id && streamPath.id !== route.videoId) return null;

    const item = raw?.libraryItem;
    const loaded = raw?.metaItem;
    const meta = loaded && (loaded.type === "Ready" || loaded.type === undefined) ? loaded.content ?? null : null;
    const state: CardState = {
        ...EMPTY_STATE,
        route: "player",
        type: text(metaPath?.type) || route?.type || text(meta?.type) || text(item?.type),
        id: text(metaPath?.id) || route?.id || text(meta?.id) || text(item?._id),
        videoId: text(streamPath?.id) || route?.videoId || text(item?.state?.video_id),
        name: text(meta?.name) || text(item?.name) || text(raw?.title),
        poster: text(meta?.poster) || text(item?.poster),
        year: text(meta?.releaseInfo) || text(meta?.year),
        runtime: text(meta?.runtime),
        timeMs: Number(item?.state?.timeOffset) || 0,
        durationMs: Number(item?.state?.duration) || 0,
        loading: true,
    };

    const videos: any[] = Array.isArray(meta?.videos) ? meta.videos : [];
    const video = videos.find((v) => v?.id === state.videoId);
    state.season = Number(video?.season ?? raw?.seriesInfo?.season) || 0;
    state.episode = Number(video?.episode ?? raw?.seriesInfo?.episode) || 0;
    state.episodeName = text(video?.title) || text(video?.name);
    // Anime without seasons: the whole list counts
    if (state.episode) state.seasonEpisodes = countEpisodes(videos, state.season);
    return { state, complete: Boolean(meta?.name) };
}
