// SPDX-License-Identifier: GPL-3.0-only
import { mpvPlayerAPI } from "../api/mpvPlayer";
import { isEmbeddedMpvEnabled } from "./mpvShellBridge";
import { getMpvPlaybackState } from "./mpvPlaybackState";

export interface Position {
    timeMs: number;
    durationMs: number;
    paused: boolean;
}

/** Position of the embedded mpv or of the <video> element; null until the video starts. */
export function readPosition(): Position | null {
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

export function readSpeed(): number {
    return isEmbeddedMpvEnabled() ? getMpvPlaybackState().speed : document.querySelector("video")?.playbackRate ?? 1;
}

export function seekTo(ms: number): void {
    if (isEmbeddedMpvEnabled()) {
        mpvPlayerAPI.setProperty("time-pos", ms / 1000);
        return;
    }
    const video = document.querySelector("video");
    if (video) video.currentTime = ms / 1000;
}

export function pausePlayer(): void {
    if (isEmbeddedMpvEnabled()) mpvPlayerAPI.setProperty("pause", true);
    else document.querySelector("video")?.pause();
}
