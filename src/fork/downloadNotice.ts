// SPDX-License-Identifier: GPL-3.0-only
// Main process: with the window in the tray, a notice of the system says when a download finished or failed.
import { Notification, type BrowserWindow } from "electron";
import { downloadController } from "../controllers/downloadController";
import { resolveAppIconPath } from "../controllers/trayController";
import { t } from "../i18n/translate";
import type { DownloadProgress } from "../interfaces/Downloads";

/** What to say, or null when there is nothing to say. */
export function noticeOf({ state, name, error, isPreload }: Pick<DownloadProgress, "state" | "name" | "error" | "isPreload">): { title: string; body: string } | null {
    if (isPreload || (state !== "completed" && state !== "failed")) return null;
    const title = name.replace(/\s+/g, " ").trim().slice(0, 120);
    return state === "completed" ? { title: t("Download finished"), body: title } : { title: t("Download failed"), body: error ? t(`${title}: ${error}`) : title };
}

export function setupDownloadNotices(getWindow: () => BrowserWindow | null): void {
    const shown = new Set<Notification>(); // kept, or their clicks are lost
    downloadController.onJobUpdate((progress) => {
        const win = getWindow(), notice = noticeOf(progress);
        if (!notice || !win || win.isDestroyed() || win.isVisible() || !Notification.isSupported()) return;
        const notification = new Notification({ ...notice, icon: resolveAppIconPath() });
        shown.add(notification);
        const forget = () => shown.delete(notification);
        notification.on("close", forget);
        notification.on("failed", forget);
        notification.on("click", () => {
            forget();
            const now = getWindow();
            if (!now || now.isDestroyed()) return;
            if (now.isMinimized()) now.restore();
            now.show();
            now.focus();
            void now.webContents.executeJavaScript(`location.hash.startsWith("#/player") || (location.hash = "#/settings/enhanced/downloads"); 0`).catch(() => {});
        });
        notification.show();
    });
}
