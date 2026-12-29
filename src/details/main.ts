// SPDX-License-Identifier: GPL-3.0-only
// Main process: keeps the TMDB key, encrypted by the system, and answers the page. The key never
// goes back to the page, to the settings backup or to the log.
import { app, ipcMain, net, safeStorage } from "electron";
import { existsSync, readFileSync, rmSync, writeFileSync } from "fs";
import { join } from "path";
import { getLogger } from "../utils/logger";
import { Tmdb, validKey } from "./tmdb";

const logger = getLogger("TitleDetails");

export function setupTitleDetails(): void {
    const file = join(app.getPath("userData"), "tmdb-key");
    const tmdb = new Tmdb((url, init) => net.fetch(url, init));
    const encrypt = async (key: string) => writeFileSync(file, await safeStorage.encryptStringAsync(key), { mode: 0o600 });
    const load = async () => {
        if (!existsSync(file)) return;
        const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(readFileSync(file));
        if (!validKey(result)) return;
        tmdb.setKey(result);
        if (shouldReEncrypt) await encrypt(result);
    };
    const ready = load().catch(() => logger.warn("The saved TMDB key could not be read; it has to be typed again."));

    ipcMain.handle("details:has-key", () => ready.then(() => tmdb.hasKey));
    ipcMain.handle("details:set-key", async (_event, raw: unknown): Promise<"ok" | "removed" | "refused" | "offline"> => {
        await ready;
        const key = typeof raw === "string" ? raw.trim() : "";
        if (!key) {
            tmdb.setKey("");
            rmSync(file, { force: true });
            return "removed";
        }
        if (!validKey(key)) return "refused";
        const good = await tmdb.check(key);
        if (!good) return good === null ? "offline" : "refused";
        tmdb.setKey(key);
        // Without encryption it only lasts until the app closes
        if (await safeStorage.isAsyncEncryptionAvailable()) await encrypt(key).catch(() => logger.warn("The TMDB key could not be saved."));
        return "ok";
    });
    const quiet = <T>(work: Promise<T>) => work.catch((err) => {
        logger.warn(`TMDB did not answer: ${/HTTP \d+/.exec(String(err))?.[0] ?? "no connection"}`);
        return null;
    });
    ipcMain.handle("details:find", (_event, q: any) => quiet(ready.then(() => tmdb.find(q?.kind, q?.id, String(q?.lang)))));
    ipcMain.handle("details:imdb", (_event, q: any) => quiet(ready.then(() => tmdb.imdbOf(q?.kind, q?.tmdb))));
}
