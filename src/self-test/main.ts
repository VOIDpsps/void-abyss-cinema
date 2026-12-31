// SPDX-License-Identifier: GPL-3.0-only
// The app started with --self-test: one window of ours in place of Stremio. README.md says what may never change here.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import * as os from "node:os";
import { readFileSync as readWhole } from "original-fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, ipcMain, screen, session, shell, type IpcMainEvent, type IpcMainInvokeEvent } from "electron";
import { ENHANCED_API, IPC_CHANNELS } from "../constants";
import { mpvPlayerController as player } from "../controllers/mpvPlayerController";
import { trayController } from "../controllers/trayController";
import { getLogger } from "../utils/logger";
import { CHANNEL, type Answers, type Info, type Progress } from "./channels";
import { judgeAll, verdict } from "./judge";
import { reportName, saveReport, scrub, tidy } from "./report";
import { measure, pause, Stopped } from "./run";
import { words } from "./texts";
import { DIAGNOSIS, type Environment, type Machine, type Measured, type Pattern, type Report, type Video } from "./types";

const logger = getLogger("SelfTest");
const PAGE = join(__dirname, "page", "page.html");
/** By the path: the same file can be written in more than one way as an address. */
function isPage(url: string): boolean {
    const same = (path: string) => (process.platform === "win32" ? path.toLowerCase() : path);
    try { return url.startsWith("file:") && same(fileURLToPath(url)) === same(PAGE); } catch { return false; }
}
/** mpv cannot read inside app.asar. */
const MEDIA = join(__dirname, "..", "..", "assets", "self-test").replace(/app\.asar(?=[\\/])/, "app.asar.unpacked");
const LONGEST_MS = 10 * 60_000, MICROSOFT_BASIC = 0x1414;
const NOT_COVERED = ["HDR and tone mapping", "shaders", "interpolation", "subtitles", "full screen", "PiP", "several screens", "long playback", "the screen itself", "the delay of the speakers", "Stremio's page, streaming and network"];

const reportsOf = (userData: string) => join(userData, "self-test", "reports");

/** The setting of the app. Later, Electron also says "off" when Chromium gave up on the card. */
let acceleration = true;

/** Before the app is ready: from here on, nothing is read from or written to the person's own profile. */
export function useOwnProfile(userData: string): void {
    trayController.markQuitting(); // closing the window ends it; there is no tray here
    const base = join(userData, "self-test");
    mkdirSync(base, { recursive: true });
    for (const old of readdirSync(base).filter((f) => /^profile(-\d+)?$/.test(f))) try { rmSync(join(base, old), { recursive: true, force: true, maxRetries: 3 }); } catch (err) { logger.warn(`An old profile is still in use, and is left for the next time: ${err}`); }
    // Always an empty one, even if something still holds the last
    const profile = join(base, existsSync(join(base, "profile")) ? `profile-${Date.now()}` : "profile");
    mkdirSync(profile);
    app.setPath("userData", profile);
    process.nextTick(() => { acceleration = app.isHardwareAccelerationEnabled(); }); // main.ts applies the setting right after this
    app.setPath("sessionData", profile);
    // No name leads anywhere: also for what Chromium does by itself, which no filter of requests sees
    app.commandLine.appendSwitch("host-resolver-rules", "MAP * ~NOTFOUND");
}

function build(): Report["app"] {
    let commit: string | null = null, changed = true;
    try {
        const info = JSON.parse(readFileSync(join(__dirname, "..", "build.json"), "utf8"));
        if (/^[0-9a-f]{40}$/.test(info.commit)) ({ commit, changed } = { commit: info.commit, changed: info.changed !== false });
    } catch { /* stays unknown, which is never proof */ }
    let asarSha256: string | null = null;
    // The normal "fs" of Electron opens app.asar as a folder
    if (app.isPackaged) try { asarSha256 = createHash("sha256").update(readWhole(join(process.resourcesPath, "app.asar"))).digest("hex"); } catch (err) { logger.warn(`app.asar: ${err}`); }
    return { version: readFileSync(join(__dirname, "..", "version"), "utf8").trim(), commit, changed, packaged: app.isPackaged, asarSha256 };
}

async function environment(win: BrowserWindow, front: boolean): Promise<Environment> {
    const info = await app.getGPUInfo("complete").catch(() => null) as { gpuDevice?: { vendorId?: number; deviceId?: number; active?: boolean; driverVersion?: string }[]; auxAttributes?: { glRenderer?: string } } | null;
    const backend = player.getBackendInfo(), mpv = player["mpv"];
    const { width, height } = win.getContentBounds(), scale = screen.getDisplayMatching(win.getBounds()).scaleFactor;
    const text = (name: string) => String(mpv?.getRawProperty(name) ?? "");
    const hex = (n: number | undefined) => `0x${(n ?? 0).toString(16).padStart(4, "0")}`;
    return {
        system: `${process.platform} ${os.release()}`, arch: process.arch, processor: os.cpus()[0]?.model.trim() ?? "", memoryGB: Math.round(os.totalmem() / 2 ** 30),
        graphics: (info?.gpuDevice ?? []).filter((g) => g.vendorId).map((g) => ({
            vendor: hex(g.vendorId), device: hex(g.deviceId), driver: g.driverVersion ?? "",
            name: g.vendorId === backend.adapterVendorId && g.deviceId === backend.adapterDeviceId ? backend.adapterDescription ?? "" : g.active ? info?.auxAttributes?.glRenderer ?? "" : "",
        })),
        // Without the names of the screens
        screens: screen.getAllDisplays().map((d) => ({ width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor), scale: d.scaleFactor, hz: Math.round(d.displayFrequency), hdr: d.depthPerComponent > 8 && /hdr|pq|2084/i.test(d.colorSpace) })),
        output: { width: Math.round(width * scale), height: Math.round(height * scale) },
        acceleration: app.isHardwareAccelerationEnabled(), backend: `${backend.backend}${backend.sharedTexture ? ", shared texture" : ""}${player["softwareFallbackTriggered"] ? ", changed to software" : ""}`,
        stayedInFront: front, electron: process.versions.electron, chromium: process.versions.chrome, mpv: text("mpv-version"), ffmpeg: text("ffmpeg-version"),
    };
}

/** Of what the player listens to, only what a window needs to draw. The rest is for Stremio's page, which is not here. */
function onlyDrawing(): void {
    const { MPV } = ENHANCED_API, keep = new Set<string>([MPV.IS_AVAILABLE, MPV.RENDERER_READY, MPV.RESIZE, MPV.SOFTWARE_FRAME_ACK, MPV.SHARED_TEXTURE_ACK, MPV.SHARED_TEXTURE_ERROR]);
    const all = (value: unknown): string[] => (typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(all) : []);
    for (const channel of [...all(ENHANCED_API), ...all(IPC_CHANNELS), ...ipcMain.eventNames().map(String)]) if (!keep.has(channel)) { ipcMain.removeAllListeners(channel); ipcMain.removeHandler(channel); }
}

/** The videos, if they are the ones we made. */
function media(): { pattern: Pattern; videos: Video[] } {
    const { pattern, videos } = JSON.parse(readFileSync(join(MEDIA, "media.json"), "utf8")) as { pattern: Pattern; videos: Video[] };
    for (const video of videos) {
        const file = join(MEDIA, video.file);
        if (!existsSync(file) || createHash("sha256").update(readFileSync(file)).digest("hex") !== video.sha256) throw new Error(`${video.id} is not the video of this version`);
    }
    return { pattern, videos };
}

/** `userData` is the person's folder, only for the reports. `opened` gives the window to the player. */
export async function openSelfTest(userData: string, opened: (win: BrowserWindow) => void): Promise<void> {
    const profile = app.getPath("userData"), reports = reportsOf(userData), lang = app.getPreferredSystemLanguages()[0] ?? "en", text = words(lang);
    const { pattern, videos } = media();

    // Nothing goes out and nothing comes in: only the files of the page
    session.defaultSession.webRequest.onBeforeRequest(({ url }, answer) => answer({ cancel: !isPage(url) }));
    session.defaultSession.setSpellCheckerEnabled(false); // it would try to download a dictionary
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));

    const win = new BrowserWindow({
        width: 1280, height: 720, useContentSize: true, minWidth: 640, minHeight: 400, title: text.title, backgroundColor: "#0c0b11",
        webPreferences: { preload: join(__dirname, "preload.js"), nodeIntegration: false, contextIsolation: true, sandbox: false, webviewTag: false, spellcheck: false, backgroundThrottling: false },
    });
    opened(win);
    win.setMenu(null);
    win.on("page-title-updated", (event) => event.preventDefault());
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (event) => event.preventDefault());

    player.attachWindow(win);
    const available = await player.init(profile);
    player.syncWindowBounds(win);
    // Asked now and remembered: when the player gives up on the card, it stops saying that there was one
    const hasCard = () => { const { sharedTexture, adapterVendorId } = player.getBackendInfo(); return sharedTexture && adapterVendorId !== MICROSOFT_BASIC; };
    let card = hasCard();
    player.initIPC();
    onlyDrawing();

    let running: AbortController | null = null, front = true;
    const stop = (why: string) => { if (running && !running.signal.aborted) { logger.info(`Stopped: ${why}`); running.abort(why); } };
    const ours = (event: IpcMainEvent | IpcMainInvokeEvent) => event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame && isPage(event.senderFrame.url);
    const progress = (now: Progress) => { if (!win.isDestroyed()) win.webContents.send(CHANNEL.PROGRESS, now); };
    win.on("minimize", () => stop("The window was minimized"));
    win.on("close", () => stop("The window was closed"));
    win.on("blur", () => { front = false; });
    win.webContents.on("render-process-gone", () => stop("The page stopped"));
    win.webContents.on("did-start-navigation", ({ isMainFrame, isSameDocument }) => { if (isMainFrame && !isSameDocument) stop("The page was loaded again"); });

    async function run(mode: string, answers: Answers): Promise<Report> {
        const control = new AbortController(), { signal } = control;
        running = control;
        front = win.isFocused();
        const chosen = mode === "complete" ? videos : mode === "quick" ? videos.filter((v) => v.quick) : videos.filter((v) => v.id === mode);
        const rounds = mode === "complete" ? 3 : 1, date = new Date(), name = reportName(date), measured = new Map<string, Measured[]>();
        const timer = setTimeout(() => stop("It took too long"), LONGEST_MS);
        const machine = (): Machine => {
            card ||= hasCard();
            return { graphics: card, gaveUp: card && player["softwareFallbackTriggered"], acceleration, front, ...answers };
        };
        const report: Report = {
            format: "voids-abyss-self-test", diagnosis: DIAGNOSIS, app: build(), startedAt: date.toISOString(), finishedAt: null, mode, roundsAsked: rounds,
            verdict: "interrupted", reason: "Not finished", environment: null, results: judgeAll(chosen, measured, machine(), rounds), notCovered: NOT_COVERED,
        };
        try {
            saveReport(reports, name, report, lang); // if the app ends here, what stays says "interrupted"
            tidy(reports);
            // Before the videos: at the end the app may be closing, and nothing can wait
            report.environment = await environment(win, front).catch(() => null);
            for (let round = 0; round < rounds; round++) for (const [i, video] of chosen.entries()) {
                progress({ text: `${video.id}${rounds > 1 ? `, ${text.round} ${round + 1}/${rounds}` : ""}`, part: (round * chosen.length + i) / (rounds * chosen.length) });
                const into: Measured = {};
                measured.set(video.id, [...(measured.get(video.id) ?? []), into]);
                await measure(player, win, video, join(MEDIA, video.file), pattern, profile, signal, into);
                await pause(300, signal);
            }
        } catch (err) {
            if (!(err instanceof Stopped)) { logger.error(`${err}`); stop(scrub(`Error: ${err instanceof Error ? err.message : err}`)); control.abort(scrub(String(err))); }
        } finally {
            clearTimeout(timer);
        }
        report.results = judgeAll(chosen, measured, machine(), rounds);
        report.finishedAt = new Date().toISOString();
        if (report.environment) report.environment.stayedInFront = front;
        const whole = verdict(report.results);
        // Stopped in the last moment, with all measured, is still stopped
        report.verdict = signal.aborted && whole.state !== "failed" ? "interrupted" : whole.state;
        report.reason = signal.aborted ? `${signal.reason}${whole.reason ? `. ${whole.reason}` : ""}` : whole.reason;
        running = null;
        return saveReport(reports, name, report, lang);
    }

    ipcMain.handle(CHANNEL.INFO, (event): Info | null => (ours(event) ? { lang, available, videos: videos.map(({ id, codecs, size, quick }) => ({ id, codecs, size, quick })) } : null));
    const yesOrNo = (value: unknown) => (typeof value === "boolean" ? value : null);
    ipcMain.handle(CHANNEL.START, async (event, mode: unknown, answers: unknown): Promise<Report | null> => {
        if (!ours(event) || running || !available) return null;
        if (mode !== "quick" && mode !== "complete" && !videos.some((v) => v.id === mode)) return null;
        const { decodes, sound } = (answers && typeof answers === "object" ? answers : {}) as Record<string, unknown>;
        const said = (decodes && typeof decodes === "object" ? decodes : {}) as Record<string, unknown>;
        return run(mode as string, { decodes: Object.fromEntries(videos.map(({ id }) => [id, yesOrNo(said[id])])), sound: yesOrNo(sound) });
    });
    ipcMain.on(CHANNEL.STOP, (event) => { if (ours(event)) stop("Stopped by the person"); });
    ipcMain.on(CHANNEL.FOLDER, (event) => { if (ours(event) && existsSync(reports)) void shell.openPath(reports); });

    // The page side of the player only draws in the address of a film
    await win.loadFile(PAGE, { hash: "/player" });
    logger.info(`Ready. Player: ${available ? player.getBackendInfo().backend : "not available"}. Nothing runs until it is asked for.`);
}
