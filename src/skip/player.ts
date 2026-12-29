// SPDX-License-Identifier: GPL-3.0-only
// Page side: follows the player, skips and draws the button.
import { ipcRenderer } from "electron";
import { STORAGE_KEYS } from "../constants";
import DiscordPresence from "../core/DiscordPresence";
import { episodeFromId } from "../discord-card/card";
import { CARD_IPC } from "../discord-card/channels";
import { readPlayer } from "../discord-card/playerState";
import { resolveLang } from "../discord-card/texts";
import { readPosition, seekTo } from "../preload/ui/playerPosition";
import Helpers from "../utils/Helpers";
import type { Episode, Segment } from "./segments";
import { Skipper, type SkipButton, type SkipMode, type SkipRules } from "./skipper";
import { SKIP_TEXTS } from "./texts";

export const SKIP_KEY = "skipSegments"; // localStorage
export const SKIP_FIND = "skip:find"; // IPC

export function skipMode(): SkipMode {
    const v = localStorage.getItem(SKIP_KEY);
    return v === "auto" || v === "off" ? v : "button"; // skipping by itself is a choice of the user
}

const inPlayer = (): boolean => location.hash.startsWith("#/player");

let mine = 0; // changes with every video
let skipper: Skipper | null = null;
let ownButton = false; // Stremio has its own data for this episode
let anime = false;
let systemLanguage = navigator.language;
let shown: { key: string; el: HTMLElement } | null = null;

/** Plugins that already do this. AniSkip also skips by itself, so anime is left to it. */
function plugins(): { buttons: boolean; aniSkip: boolean } {
    let enabled: string[] = [];
    try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.ENABLED_PLUGINS) ?? "[]");
        if (Array.isArray(parsed)) enabled = parsed.map((p) => String(p).toLowerCase());
    } catch {
        // None
    }
    return {
        buttons: enabled.some((p) => p.startsWith("tidb") || p.startsWith("dxbi")),
        aniSkip: enabled.some((p) => p.startsWith("aniskip")),
    };
}

function draw(button: SkipButton | null): void {
    const cfg = DiscordPresence.settings();
    const tx = SKIP_TEXTS[cfg.language === "auto" ? resolveLang(systemLanguage) : cfg.language];
    const chain = button?.kind === "undo" && button.chain;
    const key = button ? `${button.kind}/${button.type}/${chain ? "chain" : ""}` : "";
    if (key === (shown?.key ?? "")) return;
    shown?.el.remove();
    shown = null;
    if (!button) return;

    const el = document.createElement("button");
    el.id = "void-skip-button";
    el.type = "button";
    el.textContent = button.kind === "skip"
        ? tx[button.type]
        : `${chain ? tx.bothSkipped : button.type === "recap" ? tx.recapSkipped : tx.introSkipped} · ${tx.back}`;
    el.style.cssText = "position:fixed;right:3rem;bottom:9rem;z-index:2147483000;padding:0 1.75rem;height:3.5rem;border:0;" +
        "border-radius:1.75rem;font:600 1.1rem PlusJakartaSans,'Segoe UI',sans-serif;color:#fff;background:rgba(15,13,32,.85);" +
        "box-shadow:0 .5rem 1.5rem rgba(0,0,0,.4);cursor:pointer";
    // The player pauses on clicks and presses that reach it
    for (const name of ["mousedown", "mouseup", "pointerdown", "pointerup", "dblclick"]) {
        el.addEventListener(name, (e) => e.stopPropagation());
    }
    el.addEventListener("click", (e) => {
        e.stopPropagation();
        skipper?.press(Date.now());
        draw(null);
    });
    (document.fullscreenElement ?? document.body).appendChild(el);
    shown = { key, el };
}

async function prepare(video: number): Promise<void> {
    for (let attempt = 0; attempt < 60; attempt++) {
        if (video !== mine || !inPlayer()) return;
        const raw = await Helpers._eval('core.getState("player")').catch(() => null) as any;
        const state = readPlayer(raw, location.hash)?.state;
        const position = readPosition();
        const at = state && (state.episode ? state : episodeFromId(state.videoId));
        if (state && at && position && position.durationMs > 0) {
            const episode: Episode = { id: state.id, season: at.season, episode: at.episode, durationMs: position.durationMs };
            const segments = state.type === "movie" ? [] : await ipcRenderer.invoke(SKIP_FIND, episode).catch(() => []) as Segment[];
            if (video !== mine) return;
            anime = !state.id.startsWith("tt");
            ownButton = Boolean(raw?.introOutro?.intro || raw?.introOutro?.outro);
            skipper = segments.length ? new Skipper(segments, seekTo) : null;
            return;
        }
        await new Promise((resolve) => setTimeout(resolve, 1000));
    }
}

function tick(): void {
    const position = skipper && inPlayer() ? readPosition() : null;
    if (!skipper || !position) return draw(null);
    const { buttons, aniSkip } = plugins();
    const rules: SkipRules = {
        mode: anime && aniSkip ? "off" : skipMode(),
        othersHaveButtons: buttons || ownButton,
    };
    draw(skipper.tick(position.timeMs, position.durationMs, position.paused, Date.now(), rules));
}

export function setupSkip(): void {
    ipcRenderer.invoke(CARD_IPC.LANGUAGE).then((l: string) => { systemLanguage = l; }).catch(() => {});
    let video = "";
    const onNavigation = () => {
        // The address of the player holds the episode; other changes to it do not start over
        const next = inPlayer() ? location.hash.split("?")[0] : "";
        if (next === video) return;
        video = next;
        mine++;
        skipper = null;
        draw(null);
        if (next && skipMode() !== "off") void prepare(mine);
    };
    window.addEventListener("hashchange", onNavigation);
    onNavigation();
    setInterval(tick, 500);
}
