// SPDX-License-Identifier: GPL-3.0-only
// Main process: shows the notice, and opens the series when it is clicked.
import { ipcMain, Notification, type BrowserWindow } from "electron";
import { resolveAppIconPath } from "../controllers/trayController";

export const EPISODES_IPC = { TELL: "episodes:tell", OPEN: "episodes:open" };

const line = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** What the page sends is not trusted: plain, short text and an address inside Stremio. */
export function safeNotice(raw: any): { title: string; body: string; hash: string } | null {
    const title = line(raw?.title, 120), body = line(raw?.body, 240);
    if (!title || !/^#\/(detail\/series\/[\w%.-]{1,120})?$/.test(raw?.hash)) return null;
    return { title, body, hash: raw.hash };
}

export function setupEpisodeNotices(getWindow: () => BrowserWindow | null): void {
    let current: Notification | null = null; // kept, or its click is lost
    ipcMain.handle(EPISODES_IPC.TELL, (event, raw: unknown): boolean => {
        const win = getWindow();
        const notice = safeNotice(raw);
        if (!notice || !win || event.senderFrame !== win.webContents.mainFrame || !Notification.isSupported()) return false;
        current?.close();
        current = new Notification({ title: notice.title, body: notice.body, icon: resolveAppIconPath() });
        current.on("click", () => {
            const now = getWindow();
            if (!now) return;
            if (now.isMinimized()) now.restore();
            now.show();
            now.focus();
            now.webContents.send(EPISODES_IPC.OPEN, notice.hash);
        });
        current.show();
        return true;
    });
}
