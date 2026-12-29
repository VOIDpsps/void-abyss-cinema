// SPDX-License-Identifier: GPL-3.0-only
// Decides when to skip and what to show. No I/O: it is told the position twice a second.
import type { Segment, SegmentType } from "./segments";

export type SkipMode = "auto" | "button" | "off";

export interface SkipRules {
    mode: SkipMode;
    /** Something else already shows skip buttons here (a plugin or Stremio itself). */
    othersHaveButtons: boolean;
}

export type SkipButton =
    | { kind: "skip"; type: SegmentType; to: number }
    /** `chain`: a recap and the opening right after it were skipped; going back returns to the first. */
    | { kind: "undo"; type: SegmentType; to: number; chain?: boolean };

const BUTTON_MS = 15_000;
const UNDO_MS = 8000;
const JUMP = 5000; // a bigger step is a seek
const RETRY_MS = 2500;
const MAX_TRIES = 4;

export class Skipper {
    private last: number | null = null;
    private running = false; // the clock has really moved: before that, players drop seeks
    private current: Segment | null = null;
    private since = 0;
    private button: SkipButton | null = null;
    private buttonUntil = 0;
    private readonly skipped = new Set<Segment>();
    private seek: { to: number; from: number; at: number; tries: number } | null = null;

    constructor(private readonly segments: Segment[], private readonly doSeek: (ms: number) => void) {}

    /** Returns the button to show now, or null. */
    tick(t: number, duration: number, paused: boolean, now: number, rules: SkipRules): SkipButton | null {
        const step = this.last === null ? 0 : t - this.last;
        this.last = t;
        const ran = step > 0 && step < JUMP;
        if (ran) this.running = true;

        let mine = false; // this jump is ours, not the user's
        if (this.seek) {
            const { to, from, at, tries } = this.seek;
            if (Math.abs(t - to) < 3000) {
                mine = true;
                this.seek = null;
            } else if (Math.abs(t - from) > now - at + 3000) {
                this.seek = null; // neither there nor where it was: the user went somewhere else
            } else if (ran && now - at >= RETRY_MS) {
                if (tries < MAX_TRIES) this.go(to, now, tries + 1);
                else this.seek = null;
            }
        }
        // Going to the very start is not a choice of scene (the next episode also begins that way)
        const jumped = !mine && t >= 2000 && (step < -1500 || step >= JUMP);
        if (rules.mode === "off" || !this.running) return null;

        const end = (s: Segment) => s.end || duration;
        const segment = this.segments.find((s) => t >= s.start && t < end(s) - 2000) ?? null;
        if (segment !== this.current) {
            this.current = segment;
            this.since = now;
            if (segment && this.button?.kind === "skip") this.button = null;
            // Skips by itself only when playback runs into it: someone who seeks there wants to watch it
            if (segment && segment.type !== "credits" && rules.mode === "auto" && !jumped && !paused && !this.seek && !this.skipped.has(segment)) {
                this.skipped.add(segment);
                this.go(end(segment), now);
                const before = this.button?.kind === "undo" && now < this.buttonUntil ? this.button : null;
                this.button = before
                    ? { ...before, chain: before.chain || before.type !== segment.type }
                    : { kind: "undo", type: segment.type, to: t };
                this.buttonUntil = now + UNDO_MS;
            }
        }
        if (this.button?.kind === "undo") {
            if (now < this.buttonUntil) return this.button;
            this.button = null;
        }
        const visible = segment !== null && !this.seek && !rules.othersHaveButtons && now - this.since < BUTTON_MS;
        if (!visible) this.button = null;
        else if (!this.button) this.button = { kind: "skip", type: segment.type, to: end(segment) };
        return this.button;
    }

    press(now: number): void {
        if (!this.button) return;
        this.go(this.button.to, now);
        if (this.button.kind === "undo") this.current = null; // back in the segment: offers the button
        else this.since = -Infinity; // used: stays hidden until this segment is left
        this.button = null;
    }

    private go(to: number, now: number, tries = 1): void {
        this.seek = { to, from: this.last ?? 0, at: now, tries };
        this.doSeek(to);
    }
}
