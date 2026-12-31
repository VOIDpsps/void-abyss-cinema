// SPDX-License-Identifier: GPL-3.0-only
import { app, ipcMain, net } from "electron";
import { FORK } from "../fork/identity";
import { SKIP_CREDITS } from "./channels";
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
    ipcMain.handle(SKIP_CREDITS, (_event, id: unknown) => finder.movieCredits(String(id)));
}
