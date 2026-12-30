// SPDX-License-Identifier: GPL-3.0-only
// Folder of the streaming cache, for streaming servers that keep it wherever they are told but do not
// offer the choice (4.21, the one Stremio Service has today, and older). Newer ones do, and there
// Stremio shows its own option.
import { BrowserWindow, dialog, ipcMain } from "electron";
import { lstat, mkdir, mkdtemp, readdir, rm, rmdir, statfs } from "fs/promises";
import { isAbsolute, join, resolve, sep } from "path";
import { t } from "../i18n/translate";
import { getLogger } from "../utils/logger";

export const CACHE_IPC = { GET: "cache-folder:get", CHOOSE: "cache-folder:choose", RESET: "cache-folder:reset" };
export interface CacheFolder { folder: string; free: number | null; isDefault: boolean }
export type CacheChange = { ok: true } | { ok: false; error?: string };

const SERVER = "http://127.0.0.1:11470";
/** The server always puts its files in a folder with this name, inside the chosen one. */
const NAME = "stremio-cache";
const log = getLogger("CacheFolder");

async function ask(path: string, body?: object): Promise<any> {
    const res = await fetch(`${SERVER}${path}`, {
        signal: AbortSignal.timeout(8000),
        ...(body && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
    if (!res.ok) throw new Error(`The streaming server answered ${res.status}`);
    return res.json();
}

/** Null when there is nothing for us to offer: no server, or one whose option Stremio shows itself. */
async function read(): Promise<{ root: string; standard: string } | null> {
    const { options, values } = await ask("/settings");
    if (typeof values?.cacheRoot !== "string" || !isAbsolute(values.cacheRoot)) return null;
    if (Array.isArray(options) && options.some((o) => o?.id === "cacheRoot" && o.supportsDirectory === true)) return null;
    return { root: values.cacheRoot, standard: typeof values.appPath === "string" && isAbsolute(values.appPath) ? values.appPath : values.cacheRoot };
}

const key = (path: string) => (process.platform === "win32" ? resolve(path).toLowerCase() : resolve(path));

/** The old cache can go only if it is a real folder and the new one is not inside it. */
export async function isLeftover(old: string, root: string): Promise<boolean> {
    if (key(old) === key(join(root, NAME)) || `${key(join(root, NAME))}${sep}`.startsWith(`${key(old)}${sep}`)) return false;
    try {
        return (await lstat(old)).isDirectory();
    } catch {
        return false;
    }
}

export async function sizeOf(folder: string): Promise<number> {
    let total = 0;
    for (const entry of await readdir(folder, { withFileTypes: true }).catch(() => [])) {
        const path = join(folder, entry.name);
        if (entry.isDirectory()) total += await sizeOf(path);
        else if (entry.isFile()) total += (await lstat(path).catch(() => null))?.size ?? 0;
    }
    return total;
}

const readable = (bytes: number) => (bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`);

async function offerCleaning(old: string, win: BrowserWindow | null): Promise<void> {
    const size = await sizeOf(old);
    if (size === 0) return;
    const options = {
        type: "question" as const,
        title: t("Streaming Cache Folder"),
        message: t("Delete the cache left in the old folder?"),
        detail: t(`${readable(size)} in ${old}. The app no longer uses it.`),
        buttons: [t("Delete"), t("Keep")],
        defaultId: 0,
        cancelId: 1,
        noLink: true,
    };
    const { response } = win ? await dialog.showMessageBox(win, options) : await dialog.showMessageBox(options);
    if (response !== 0) return;
    await ask("/removeAll").catch(() => { /* files in use stay, and are not used again */ });
    await rm(old, { recursive: true, force: true, maxRetries: 3 }).catch((err) => log.warn(`Some of the old cache stayed in ${old}: ${err.message}`));
}

async function move(root: string, from: string, win: BrowserWindow | null): Promise<CacheChange> {
    try {
        const folder = join(root, NAME);
        await mkdir(folder, { recursive: true });
        await rmdir(await mkdtemp(join(folder, "write-check-")));
    } catch (err) {
        log.warn(`Can't use ${root}: ${(err as Error).message}`);
        return { ok: false, error: "The app can't save files in that folder." };
    }
    await ask("/settings", { cacheRoot: root });
    log.info(`Streaming cache: ${root}`);
    const old = join(from, NAME);
    if (await isLeftover(old, root)) await offerCleaning(old, win);
    return { ok: true };
}

export function setupCacheFolder(getWindow: () => BrowserWindow | null): void {
    let busy = false;
    const guarded = (work: (win: BrowserWindow, now: { root: string; standard: string }) => Promise<CacheChange>) =>
        async (event: Electron.IpcMainInvokeEvent): Promise<CacheChange> => {
            const win = getWindow();
            if (busy || !win || event.senderFrame !== win.webContents.mainFrame) return { ok: false };
            busy = true;
            try {
                const now = await read();
                return now ? await work(win, now) : { ok: false };
            } catch (err) {
                log.warn((err as Error).message);
                return { ok: false, error: "The streaming server did not answer." };
            } finally {
                busy = false;
            }
        };

    ipcMain.handle(CACHE_IPC.GET, async (): Promise<CacheFolder | null> => {
        const now = await read().catch(() => null);
        if (!now) return null;
        const space = await statfs(now.root).catch(() => null);
        return { folder: join(now.root, NAME), free: space && space.bavail * space.bsize, isDefault: key(now.root) === key(now.standard) };
    });
    // The page only opens the window: the person is who picks the folder
    ipcMain.handle(CACHE_IPC.CHOOSE, guarded(async (win, now) => {
        const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: t("Choose Cache Folder"), defaultPath: now.root, properties: ["openDirectory", "createDirectory"] });
        return canceled || !filePaths[0] || key(filePaths[0]) === key(now.root) ? { ok: false } : move(filePaths[0], now.root, win);
    }));
    ipcMain.handle(CACHE_IPC.RESET, guarded((win, now) => move(now.standard, now.root, win)));
}
