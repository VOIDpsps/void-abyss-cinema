// SPDX-License-Identifier: GPL-3.0-only
import { app, ipcMain, net } from "electron";
import { FORK } from "../fork/identity";
import { SYSTEM_LOCALE } from "../player-menu/channels";
import { SKIP_MOVIE } from "./channels";
import { SegmentFinder } from "./segments";

export function setupSkipLookup(): void {
    const finder = new SegmentFinder((url, init) => net.fetch(url, init), `${FORK.SLUG}/${app.getVersion()}`);
    ipcMain.handle("skip:find", (_event, raw: any) =>
        finder.find({
            id: String(raw?.id ?? ""),
            season: Number(raw?.season) || 0,
            episode: Number(raw?.episode) || 0,
            durationMs: Number(raw?.durationMs) || 0,
        }));
    ipcMain.handle(SYSTEM_LOCALE, () => app.getSystemLocale());
    ipcMain.handle(SKIP_MOVIE, (_event, id: unknown) => finder.movie(String(id)));
}
