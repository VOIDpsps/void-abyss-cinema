// SPDX-License-Identifier: GPL-3.0-only
/** Raise it when a check, a limit or a video changes: old and new reports stop being comparable. */
export const DIAGNOSIS = 3;

export const STATES = ["approved", "failed", "inconclusive", "interrupted", "ignored", "not_supported"] as const;
export type State = (typeof STATES)[number];
export const CHECKS = ["plays", "decoder", "picture", "window", "smooth", "sync"] as const;
export type Check = (typeof CHECKS)[number];

export interface Video {
    id: string;
    file: string;
    codec: string;
    /** For asking the browser engine what the graphics card decodes. */
    codecs: string;
    bits: number;
    size: [number, number];
    fps: number;
    seconds: number;
    quick: boolean;
    sha256: string;
}

export interface Pattern {
    bits: { x: number; y: number; w: number; h: number; step: number; count: number };
    colors: { x: number; y: number; w: number; h: number; step: number; rgb: string[] };
}

/** What a picture says about itself. `frame` is null when the squares cannot be read. */
export interface Seen {
    frame: number | null;
    /** The largest difference of a color, of 255. */
    colorError: number | null;
}

/** What is measured of a video in one round. What is not there was not measured. */
export interface Measured {
    plays?: { codec: string | null; width: number | null; height: number | null; fps: number | null; bits: number | null; started: boolean };
    decoder?: { current: string | null };
    /** The frame that was asked for. */
    asked?: number;
    picture?: Seen;
    window?: Seen;
    smooth?: { seconds: number; expected: number; reached: number; dropped: number };
    /** `device`: mpv has a sound device open. */
    sync?: { device: boolean; samples: number; medianMs: number; worstMs: number };
}

export interface Machine {
    /** False when the processor draws the picture. */
    graphics: boolean;
    /** The card was in use, and the player gave up on it. */
    gaveUp: boolean;
    /** The setting of the app. */
    acceleration: boolean;
    /** The window stayed in front all the time. */
    front: boolean;
    /** By video: whether the browser engine says that the card decodes it. Null: it did not answer. */
    decodes: Record<string, boolean | null>;
    /** Whether the browser engine sees a sound device. Null: it did not answer. */
    sound: boolean | null;
}

export interface Round { state: State; reason: string; measured: Record<string, unknown> | null }
export interface Result { video: string; check: Check; kind: "objective" | "approximate"; state: State; reason: string; limit: string; rounds: Round[] }

export interface Environment {
    system: string;
    arch: string;
    processor: string;
    memoryGB: number;
    graphics: { vendor: string; device: string; name: string; driver: string }[];
    screens: { width: number; height: number; scale: number; hz: number; hdr: boolean }[];
    output: { width: number; height: number };
    acceleration: boolean;
    backend: string;
    stayedInFront: boolean;
    electron: string;
    chromium: string;
    mpv: string;
    ffmpeg: string;
}

export interface Report {
    format: "voids-abyss-self-test";
    diagnosis: number;
    app: { version: string; commit: string | null; changed: boolean; packaged: boolean; asarSha256: string | null };
    startedAt: string;
    finishedAt: string | null;
    mode: string;
    roundsAsked: number;
    verdict: State;
    reason: string;
    environment: Environment | null;
    results: Result[];
    notCovered: string[];
}
