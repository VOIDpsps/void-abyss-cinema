// SPDX-License-Identifier: GPL-3.0-only
// Where the opening, the recap, the credits and the scenes with them are, as marks on the bar of the player. They are
// drawn next to the marks of the chapters of the file (chapterMarkers.ts), which stay as they are, and in the color of
// the theme. The same option in Settings > Player turns both off.
import { forkLang } from "../look/texts";
import { isChapterMarkersEnabled } from "../preload/ui/player/chapterMarkers";
import type { Segment } from "./segments";
import { SKIP_TEXTS } from "./texts";

export type MarkType = Segment["type"] | "scene";
/** Milliseconds. */
export interface Mark { type: MarkType; start: number; end: number }

const ID = "void-marks", LOGO = 20_000;
let marks: Mark[] = [];

export function setMarks(next: Mark[]): void {
    marks = next;
}

/** The marks of an episode, from what is known to skip. */
export const episodeMarks = (segments: Segment[], duration: number): Mark[] => segments.map((s) => ({ type: s.type, start: s.start, end: s.end || duration }));

/**
 * The marks of a movie. Nobody writes down where the scene is, but it is what is left between two pieces of credits, or
 * after the last one when TMDB says that there is a scene. `scenes`: TMDB does.
 */
export function movieMarks(segments: Segment[], duration: number, scenes: boolean): Mark[] {
    const credits = segments.filter((s) => s.type === "credits" && s.start > duration * 0.6 && s.start < duration - 5000).sort((a, b) => a.start - b.start);
    // Times of another cut of the movie, longer than this one, would be in the wrong place
    if (!credits.length || credits[0].start > duration - 30_000 || credits.some((s) => s.end > duration + LOGO)) return [];
    const out: Mark[] = [];
    credits.forEach((s, i) => {
        const end = Math.min(s.end || duration, duration), next = credits[i + 1]?.start ?? duration;
        out.push({ type: "credits", start: s.start, end });
        // The last seconds may only be the logo of the studio
        if (next - end >= (i < credits.length - 1 ? 8000 : LOGO) && (scenes || i < credits.length - 1)) out.push({ type: "scene", start: end, end: next });
    });
    return out;
}

/** What is at this moment, to show with the preview of the bar. */
export function markAt(seconds: number): string | null {
    const ms = seconds * 1000, mark = isChapterMarkersEnabled() ? marks.find((m) => ms >= m.start - 250 && ms < m.end) : undefined;
    return mark ? SKIP_TEXTS[forkLang()].marks[mark.type] : null;
}
export const hasMarks = (): boolean => marks.length > 0;

export function drawMarks(duration: number): void {
    const before = document.getElementById(ID);
    const slider = marks.length && duration > 0 && isChapterMarkersEnabled() ? document.querySelector<HTMLElement>('[class*="seek-bar-container-"] [class*="slider-container-"]:not(.disabled)') : null;
    if (!slider) return before?.remove();
    const key = `${Math.round(duration / 1000)}|${marks.map((m) => `${m.type}${m.start}-${m.end}`)}`;
    if (before?.parentElement === slider && before.dataset.key === key) return;
    before?.remove();

    const overlay = document.createElement("div");
    overlay.id = ID;
    overlay.dataset.key = key;
    overlay.style.cssText = "position:absolute;inset:0;z-index:5;overflow:visible;pointer-events:none";
    // The opening and the recap are worth leaving: they also get a mark at the end
    const at = new Set(marks.flatMap((m) => (m.type === "intro" || m.type === "recap" ? [m.start, m.end] : [m.start])));
    for (const ms of at) {
        if (ms < 1000 || ms > duration - 1000) continue;
        const tick = document.createElement("div");
        tick.style.cssText = `position:absolute;left:${(ms / duration) * 100}%;top:50%;translate:-50% -50%;width:4px;height:15px;border-radius:2px;background:var(--accent-background-color,#e8b04b);box-shadow:0 0 0 1.5px rgba(0,0,0,.7)`;
        overlay.append(tick);
    }
    if (getComputedStyle(slider).position === "static") slider.style.position = "relative";
    slider.append(overlay);
}
