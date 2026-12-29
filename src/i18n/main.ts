// SPDX-License-Identifier: GPL-3.0-only
// Main process: the menu of the tray icon follows the language of the page.
import { app, ipcMain } from "electron";
import { isLang, resolveLang } from "../discord-card/texts";
import { setLang } from "./translate";

/** Starts with the system's language; the page sends the chosen one when it opens. */
export function setupLanguage(refresh: () => void): void {
    setLang(resolveLang(app.getPreferredSystemLanguages()[0] ?? app.getLocale()));
    ipcMain.on("fork:language", (_event, lang: unknown) => {
        if (isLang(lang) && setLang(lang)) refresh();
    });
}
