// SPDX-License-Identifier: GPL-3.0-only
// Main process: tells the page when the window goes to the tray and when it comes back.
import { app, type BrowserWindow } from "electron";

export const IN_TRAY = "fork:in-tray";

export function watchTray(getWindow: () => BrowserWindow | null): void {
    app.on("browser-window-created", (_event, win) => {
        const tell = (inTray: boolean) => {
            if (win === getWindow() && !win.webContents.isDestroyed()) win.webContents.send(IN_TRAY, inTray);
        };
        win.on("hide", () => tell(true));
        win.on("show", () => tell(false));
    });
}
