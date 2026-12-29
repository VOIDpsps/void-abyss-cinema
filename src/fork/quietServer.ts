// SPDX-License-Identifier: GPL-3.0-only
// Windows: starts the streaming server of the installed Stremio Service directly, the same way the
// service does (its src/server.rs), so there is no second icon in the tray. Nothing is copied or
// downloaded: these are the files of the user's own installation. The server ends with the app.
import { spawn, type ChildProcess } from "child_process";
import { app } from "electron";
import { existsSync } from "fs";
import { get } from "http";
import { dirname, join } from "path";

let server: ChildProcess | null = null;

/** Is a streaming server already answering (left by another app, for example)? */
function online(): Promise<boolean> {
    return new Promise((resolve) => {
        const req = get("http://127.0.0.1:11470/settings", { timeout: 1500 }, (res) => {
            res.resume();
            resolve(res.statusCode === 200);
        });
        req.on("timeout", () => req.destroy());
        req.on("error", () => resolve(false));
    });
}

export async function startQuietServer(serviceExe: string, log: (message: string) => void): Promise<boolean> {
    if (server) return true;
    const dir = dirname(serviceExe);
    const [runtime, script, ffmpeg, ffprobe] = ["stremio-runtime.exe", "server.js", "ffmpeg.exe", "ffprobe.exe"].map((f) => join(dir, f));
    if (![runtime, script, ffmpeg, ffprobe].every((f) => existsSync(f))) return false;
    if (await online()) {
        log("A streaming server is already running.");
        return true;
    }
    const child = spawn(runtime, [script], {
        cwd: dir,
        env: { ...process.env, FFMPEG_BIN: ffmpeg, FFPROBE_BIN: ffprobe },
        stdio: "ignore",
        windowsHide: true,
    });
    const started = await new Promise<boolean>((resolve) => {
        child.once("spawn", () => resolve(true));
        child.once("error", () => resolve(false));
    });
    if (!started) return false;
    server = child;
    child.once("exit", (code) => {
        server = null;
        log(`Streaming server ended (${code}).`);
    });
    // "quit" also comes when the app leaves through app.exit(), which skips will-quit
    app.once("quit", () => server?.kill());
    process.once("exit", () => server?.kill());
    log("Streaming server of Stremio Service started without its tray icon.");
    return true;
}
