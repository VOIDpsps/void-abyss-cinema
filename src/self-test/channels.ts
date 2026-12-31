// SPDX-License-Identifier: GPL-3.0-only
/** Only registered when the app was started for the self-test. */
export const CHANNEL = { INFO: "self-test:info", START: "self-test:start", STOP: "self-test:stop", FOLDER: "self-test:folder", PROGRESS: "self-test:progress" } as const;

export interface Info { lang: string; available: boolean; videos: { id: string; codecs: string; size: [number, number]; quick: boolean }[] }
/** What the browser engine says of this PC, to compare with mpv. */
export interface Answers { decodes: Record<string, boolean | null>; sound: boolean | null }
export interface Progress { text: string; part: number }
