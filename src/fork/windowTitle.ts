// SPDX-License-Identifier: GPL-3.0-only
// Main process: Stremio Web names the window "Stremio - Freedom to Stream"; it gets our name instead.
import { app } from "electron";
import { FORK } from "./identity";

/** Keeps what the page says besides Stremio's own name, such as the title being watched. */
export function windowTitle(page: string): string {
    const rest = page.replace(/\s*[-–—|·]\s*Stremio$/i, "").trim();
    return !rest || /^Stremio\b/i.test(rest) ? FORK.NAME : `${rest} - ${FORK.NAME}`;
}

export function setupWindowTitle(): void {
    app.on("browser-window-created", (_event, win) => {
        win.on("page-title-updated", (event, title) => {
            event.preventDefault();
            win.setTitle(windowTitle(title));
        });
    });
}
