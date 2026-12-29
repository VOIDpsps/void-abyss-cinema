// SPDX-License-Identifier: GPL-3.0-only
// The window only shows Stremio: what the app offers to its page (player, downloads, files) is not
// for other sites. A link to one of them opens in the browser, like the ones that ask for a new tab.
import type { BrowserWindow } from "electron";
import { URLS } from "../constants";
import { getLogger } from "../utils/logger";

const HOME = new URL(URLS.STREMIO_WEB).origin;

export function isStremio(url: unknown): boolean {
    try {
        return new URL(String(url)).origin === HOME;
    } catch {
        return false;
    }
}

export function keepOnStremio(win: BrowserWindow, openOutside: (url: string) => void): void {
    const logger = getLogger("Navigation");
    const page = win.webContents;
    const stop = (event: { preventDefault(): void }, url: string, open: boolean) => {
        if (isStremio(url)) return;
        event.preventDefault();
        logger.warn("The window stays on Stremio; another address was not opened in it.");
        if (open && /^https?:/i.test(url)) openOutside(url);
    };
    page.on("will-navigate", (event) => stop(event, event.url, true));
    page.on("will-redirect", (event) => { if (event.isMainFrame) stop(event, event.url, false); });
    // Whatever way it got there
    page.on("did-navigate", (_event, url) => { if (!isStremio(url)) void win.loadURL(URLS.STREMIO_WEB); });
}
