// SPDX-License-Identifier: GPL-3.0-only
// Watches the page and tells the Discord card what is on screen. Same name and entry points as in
// the original app; what the card looks like is decided in src/discord-card.
import DiscordPresence from "../../core/DiscordPresence";
import { EMPTY_STATE, type CardState } from "../../discord-card/card";
import { readPlayer } from "../../discord-card/playerState";
import PlayerState from "../../interfaces/PlayerState";
import Helpers from "../../utils/Helpers";
import PlaybackState from "../../utils/PlaybackState";
import { isEmbeddedMpvEnabled } from "./mpvShellBridge";
import { getMpvPlaybackState, subscribeMpvPlayback } from "./mpvPlaybackState";

const HEARTBEAT = 5000; // corrects the card after buffering
const JUMP = 3000; // a bigger difference is a seek
const RETRIES = 30;
const PROFILE_CHANGED = "stremio-enhanced-profile-changed"; // see profileSyncBridge.ts
const VIDEO_EVENTS = ["playing", "pause", "seeked", "timeupdate", "durationchange"] as const;

interface Position {
    timeMs: number;
    durationMs: number;
    paused: boolean;
}

let navigation = 0; // invalidates pending reads of the previous screen
let listening: AbortController | null = null;
let info: CardState | null = null; // title in the player
let sent: (Position & { at: number }) | null = null;

const inPlayer = (): boolean => location.hash.startsWith("#/player");

/** The element or the embedded mpv; null until the video starts. */
function readPosition(): Position | null {
    if (isEmbeddedMpvEnabled()) {
        const mpv = getMpvPlaybackState();
        return mpv.path && (mpv.duration > 0 || mpv.timePos > 0)
            ? { timeMs: mpv.timePos * 1000, durationMs: mpv.duration * 1000, paused: mpv.paused }
            : null;
    }
    const video = document.querySelector("video");
    return video && video.readyState > 0
        ? {
            timeMs: video.currentTime * 1000,
            durationMs: Number.isFinite(video.duration) ? video.duration * 1000 : 0,
            paused: video.paused && !video.ended,
        }
        : null;
}

function publish(force: boolean): void {
    if (!info || !inPlayer() || discordTracker._externalPlayerActive) return;
    const pos = readPosition();
    if (!force) {
        if (!pos) return;
        if (sent && sent.paused === pos.paused) {
            const elapsed = Date.now() - sent.at;
            const expected = sent.timeMs + (sent.paused ? 0 : elapsed);
            if (Math.abs(pos.timeMs - expected) < JUMP && elapsed < HEARTBEAT) return;
        }
    }
    sent = pos && { ...pos, at: Date.now() };
    DiscordPresence.update(pos ? { ...info, ...pos, durationMs: pos.durationMs || info.durationMs, loading: false } : info);
}

/** Reads the title from Stremio's core, again and again until its details are loaded. */
async function readTitle(mine: number): Promise<void> {
    for (let attempt = 0; attempt < RETRIES; attempt++) {
        const raw = await Helpers._eval('core.getState("player")').catch(() => null);
        if (mine !== navigation || !inPlayer()) return;
        const read = readPlayer(raw, location.hash) ?? readPlayer(null, location.hash);
        // Without details for a while (an addon that has none), what is known has to do
        if (read && (read.complete || attempt === 3)) {
            const changed = JSON.stringify(read.state) !== JSON.stringify(info);
            info = read.state;
            if (changed) publish(true);
        }
        if (read?.complete) return;
        await new Promise((resolve) => setTimeout(resolve, 1000));
    }
}

async function readDetails(mine: number): Promise<void> {
    const [, type, id] = location.hash.match(/^#\/detail\/([^/]+)\/([^/?#]+)/) ?? [];
    if (!id) return;
    let decoded = id;
    try {
        decoded = decodeURIComponent(id);
    } catch {
        // Used as it is
    }
    const meta = await PlaybackState.getMetaDetails(decoded).catch(() => null);
    if (mine !== navigation || !meta) return;
    DiscordPresence.update({ ...EMPTY_STATE, route: "detail", type, id: decoded, name: meta.name, poster: meta.poster ?? "" });
}

export const discordTracker = {
    // Set by externalPlayerInterceptor.ts
    _externalPlayerActive: false,
    lastPlayerState: null as PlayerState | null,

    init: (): void => {
        discordTracker.stop();
        listening = new AbortController();
        const { signal } = listening;
        window.addEventListener("hashchange", discordTracker.handleNavigation, { signal });

        const syncSession = () => DiscordPresence.syncSession();
        window.addEventListener(PROFILE_CHANGED, syncSession, { signal });
        window.addEventListener("storage", (e) => {
            if (!e.key || e.key === "profile") syncSession();
        }, { signal });

        if (isEmbeddedMpvEnabled()) {
            signal.addEventListener("abort", subscribeMpvPlayback((event) => {
                if (event === "load") {
                    sent = null;
                    if (inPlayer()) void readTitle(navigation);
                } else if (event !== "ended" && event !== "volume") {
                    publish(false);
                }
            }));
        } else {
            // Stremio replaces the <video> between episodes; media events do not bubble but can be captured
            const onVideo = (e: Event) => {
                if (e.target === document.querySelector("video")) publish(false);
            };
            for (const name of VIDEO_EVENTS) document.addEventListener(name, onVideo, { capture: true, signal });
        }
        discordTracker.handleNavigation();
    },

    stop: (): void => {
        navigation++;
        listening?.abort();
        listening = null;
        info = sent = null;
    },

    handleNavigation: (): void => {
        if (!listening) return;
        const mine = ++navigation;
        if (inPlayer()) {
            discordTracker._externalPlayerActive = false;
            void readTitle(mine);
            return;
        }
        info = sent = null;
        if (discordTracker._externalPlayerActive) return;
        if (location.hash.startsWith("#/detail")) void readDetails(mine);
        else DiscordPresence.update(EMPTY_STATE);
    },

    /** Progress of VLC, mpv or PotPlayer, in seconds. */
    externalPosition: ({ position, duration, state }: { position: number; duration?: number | null; state: string }): void => {
        const last = discordTracker.lastPlayerState;
        if (!listening || !last || (state !== "playing" && state !== "paused")) return;
        const read = readPlayer({
            metaItem: { content: last.metaDetails },
            seriesInfo: last.seriesInfoDetails,
            selected: last.selected,
            libraryItem: last.libraryItem,
        }, "");
        if (!read) return;
        DiscordPresence.update({
            ...read.state,
            timeMs: position * 1000,
            durationMs: (duration ?? 0) * 1000,
            paused: state === "paused",
            loading: false,
            external: true,
        });
    },
};
