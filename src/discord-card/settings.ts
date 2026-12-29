// SPDX-License-Identifier: GPL-3.0-only
import { isLang, type Lang } from "./texts";

/** Content types the user can hide, as Stremio names them. */
export const HIDEABLE_TYPES = ["movie", "series", "tv", "channel"] as const;

export interface CardSettings {
    language: "auto" | Lang;
    /** Privacy mode: the card never says what is being watched. */
    privacy: boolean;
    /** IMDb/anime ids (tt0903747, kitsu:7442) or parts of titles. */
    blocklist: string[];
    /** What blocked titles show: a generic card or nothing. */
    blockMode: "privacy" | "hide";
    hideTypes: string[];
    showInMenu: boolean;
    /** Also show what other devices of the same Stremio account are playing. */
    otherDevices: boolean;
}

/** localStorage key (renderer) that holds the settings as JSON. */
export const SETTINGS_KEY = "discordCard";

/** Accepts anything (old versions, imported backups) and returns valid settings. */
export function normalizeSettings(raw: unknown): CardSettings {
    const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const strings = (v: unknown, max: number): string[] =>
        Array.isArray(v)
            ? [...new Set(v.filter((s): s is string => typeof s === "string").map((s) => s.trim().slice(0, 200)).filter(Boolean))].slice(0, max)
            : [];
    return {
        language: isLang(r.language) ? r.language : "auto",
        privacy: r.privacy === true,
        blocklist: strings(r.blocklist, 500),
        blockMode: r.blockMode === "hide" ? "hide" : "privacy",
        hideTypes: strings(r.hideTypes, 10).filter((t) => (HIDEABLE_TYPES as readonly string[]).includes(t)),
        showInMenu: r.showInMenu !== false,
        otherDevices: r.otherDevices === true,
    };
}

export function parseSettings(json: string | null): CardSettings {
    try {
        return normalizeSettings(JSON.parse(json ?? "{}"));
    } catch {
        return normalizeSettings({});
    }
}
