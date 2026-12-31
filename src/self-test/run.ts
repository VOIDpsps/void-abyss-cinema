// SPDX-License-Identifier: GPL-3.0-only
// Plays each video with the player that a film uses and writes down what happened. It decides nothing: that is judge.ts.
import { existsSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { ipcMain, nativeImage, type BrowserWindow, type NativeImage } from "electron";
import { ENHANCED_API } from "../constants";
import type { mpvPlayerController } from "../controllers/mpvPlayerController";
import { readPattern } from "./picture";
import type { Measured, Pattern, Seen, Video } from "./types";

type Player = typeof mpvPlayerController;
const START_MS = 15_000, ARRIVE_MS = 5_000, SETTLE_MS = 1500, MEASURE_MS = 5000, SAMPLE_MS = 100, ASKED = 150;

export class Stopped extends Error {}
export const pause = (ms: number, signal: AbortSignal): Promise<void> => new Promise((resolve, reject) => {
    const stop = () => { clearTimeout(timer); reject(new Stopped()); };
    if (signal.aborted) return stop();
    const timer = setTimeout(() => { signal.removeEventListener("abort", stop); resolve(); }, ms);
    signal.addEventListener("abort", stop, { once: true });
});

/** Counts the frames that the page says it has drawn. */
class Drawn {
    public times: number[] = [];
    private readonly add = () => { this.times.push(performance.now()); };
    private readonly channels = [ENHANCED_API.MPV.SHARED_TEXTURE_ACK, ENHANCED_API.MPV.SOFTWARE_FRAME_ACK];
    public constructor() { for (const channel of this.channels) ipcMain.on(channel, this.add); }
    public end(): void { for (const channel of this.channels) ipcMain.off(channel, this.add); }
}

const number = (value: unknown): number | null => (value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Number(value));

/** From the name of a pixel format: "yuv420p10", "p010", "nv12"... */
export function bitsOf(format: string | null | undefined): number | null {
    if (!format) return null;
    if (/^(nv12|nv21)$/.test(format)) return 8; // the 12 is not of bits
    if (/p010|p10|10(le|be)?$|x2rgb10/.test(format)) return 10;
    if (/p012|p12|12(le|be)?$/.test(format)) return 12;
    return /^(nv12|nv21|yuv\w*p|yuvj\w*p|uyvy422|bgr0|rgb0)$/.test(format) ? 8 : null;
}

function look(image: NativeImage, pattern: Pattern): Seen {
    const { width, height } = image.getSize(), pixels = image.toBitmap();
    return readPattern(pixels, width, height, pattern);
}

/** What the player shows by itself, before the page: mpv writes its picture in our own profile. */
async function decoded(player: Player, folder: string, pattern: Pattern, signal: AbortSignal): Promise<Seen> {
    const file = join(folder, "frame.png");
    rmSync(file, { force: true });
    player["mpv"]!.command("screenshot-to-file", file, "video");
    // Written little by little: it is ready when it stops growing and can be read
    for (let i = 0, size = -1; i < 100; i++) {
        await pause(100, signal);
        const now = existsSync(file) ? statSync(file).size : -1;
        if (now > 0 && now === size) {
            const image = nativeImage.createFromPath(file);
            if (!image.isEmpty()) { rmSync(file, { force: true }); return look(image, pattern); }
        }
        size = now;
    }
    return { frame: null, colorError: null };
}

/** As Stremio does when a film opens, but with a file of the app, which its page could never ask for. */
function open(player: Player, file: string): void {
    const mpv = player["mpv"]!;
    player["mediaEpoch"] += 1;
    player["clearCachedStreamStats"]();
    player["videoReadyState"].beginTransition(true);
    player["playbackActive"] = true;
    player["reconcileHdrMode"]();
    player["applyMpvProperty"]("hwdec", process.platform === "darwin" ? "auto" : "auto-copy", true);
    mpv.property("mute", true); // the sound still sets the pace, but nobody has to hear it
    mpv.property("loop-file", "inf");
    mpv.property("pause", false);
    mpv.property("screenshot-high-bit-depth", false);
    mpv.property("screenshot-tag-colorspace", false); // it would change the colors of what is saved, up to 12 of 255
    mpv.property("screenshot-png-compression", 1);
    mpv.command("loadfile", file);
}

/** Fills `into` as it goes, so that what was measured before a stop is not lost. */
export async function measure(player: Player, win: BrowserWindow, video: Video, file: string, pattern: Pattern, folder: string, signal: AbortSignal, into: Measured): Promise<void> {
    const mpv = player["mpv"]!, drawn = new Drawn();
    const read = (name: string): number | null => number(mpv.getRawProperty(name));
    try {
        open(player, file);
        for (const end = performance.now() + START_MS; drawn.times.length < 3 && performance.now() < end;) await pause(50, signal);
        const stats = player.getPlaybackStats(), started = drawn.times.length >= 3;
        into.plays = { started, codec: stats.videoFormat ?? null, width: stats.width ?? null, height: stats.height ?? null, fps: stats.containerFps ?? null, bits: bitsOf(stats.pixelFormat) };
        if (!started) return;

        await pause(SETTLE_MS, signal);
        const drops = () => (read("frame-drop-count") ?? 0) + (read("decoder-frame-drop-count") ?? 0);
        const before = drops(), sync: number[] = [];
        drawn.times = [];
        const from = performance.now();
        while (performance.now() - from < MEASURE_MS) {
            await pause(SAMPLE_MS, signal);
            const distance = read("avsync");
            if (distance !== null) sync.push(Math.abs(distance) * 1000);
        }
        const until = performance.now(), dropped = Math.max(0, drops() - before);
        const times = drawn.times.filter((time) => time <= until);
        // By the clock and not from the first frame, or a picture that stands still at the start would not count.
        // One less: the edges of the time can cut a frame at each side
        const seconds = (until - from) / 1000;
        into.smooth = { seconds: Math.round(seconds * 100) / 100, expected: Math.floor(seconds * video.fps) - 1, reached: times.length, dropped };
        into.decoder = { current: player.getPlaybackStats().hwdecCurrent ?? null };
        const device = mpv.getRawProperty("current-ao");
        sync.sort((a, b) => a - b);
        into.sync = { device: Boolean(device) && device !== "null", samples: sync.length, medianMs: Math.round(sync[sync.length >> 1] ?? 0), worstMs: Math.round(sync.at(-1) ?? 0) };

        // A frame known by its number, asked for by its time
        mpv.property("pause", true);
        await pause(200, signal);
        mpv.command("seek", String(ASKED / video.fps), "absolute+exact");
        await pause(500, signal);
        into.asked = ASKED;
        // On a slow PC a frame from before the request may still arrive after it. What counts is where the window
        // stops: one that never gets there is left with the wrong frame
        for (const end = performance.now() + ARRIVE_MS; ; await pause(200, signal)) {
            into.window = look(await win.webContents.capturePage(), pattern);
            if (into.window.frame === ASKED || performance.now() >= end) break;
        }
        into.picture = await decoded(player, folder, pattern, signal);
    } finally {
        drawn.end();
        player.stopPlayback();
    }
}
