// SPDX-License-Identifier: GPL-3.0-only
// Plugins can ask for downloads. The app only saves videos and subtitles, and only in the downloads
// folder or in one the person chose or agreed to.
import { app, dialog, type BrowserWindow } from "electron";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { join, resolve } from "path";
import { t } from "../i18n/translate";

const MEDIA = /\.(mkv|mp4|avi|webm|mov|m4v|ts|m2ts|mts|wmv|flv|mpg|mpeg|ogv|3gp|srt|vtt|ass|ssa|sub|idx)$/i;

/** The same path when it is a video or a subtitle; otherwise it becomes one, whatever it was called. */
export const mediaPath = (path: string): string => (MEDIA.test(path) ? path : `${path}.mkv`);

const file = () => join(app.getPath("userData"), "download-folders.json");
const refused = new Set<string>(); // until the app closes, so nobody is asked again and again
let folders: Set<string> | null = null;
const key = (folder: string) => (process.platform === "win32" ? resolve(folder).toLowerCase() : resolve(folder));

function load(): Set<string> {
    if (folders) return folders;
    let saved: unknown = [];
    try {
        if (existsSync(file())) saved = JSON.parse(readFileSync(file(), "utf8"));
    } catch { /* starts again */ }
    folders = new Set(Array.isArray(saved) ? saved.filter((f) => typeof f === "string") : []);
    return folders;
}

export const isFolderAllowed = (folder: string): boolean => load().has(key(folder));

export function allowFolder(folder: string): void {
    if (isFolderAllowed(folder)) return;
    load().add(key(folder));
    try {
        writeFileSync(file(), JSON.stringify([...load()], null, 2));
    } catch { /* it is asked again next time */ }
}

/** Asks about folders the person did not choose in the app. The folder is not touched before the answer. */
export async function askAboutFolders(wanted: unknown[], win: BrowserWindow | null): Promise<void> {
    for (const folder of new Set(wanted)) {
        if (typeof folder !== "string" || !folder || isFolderAllowed(folder) || refused.has(key(folder))) continue;
        refused.add(key(folder));
        const options = {
            type: "question" as const,
            title: t("Download folder"),
            message: t("Let plugins save and look for videos in this folder?"),
            detail: folder.slice(0, 300),
            buttons: [t("Yes"), t("Cancel")],
            defaultId: 1,
            cancelId: 1,
            noLink: true,
        };
        const { response } = win ? await dialog.showMessageBox(win, options) : await dialog.showMessageBox(options);
        if (response !== 0) continue;
        refused.delete(key(folder));
        allowFolder(folder);
    }
}
