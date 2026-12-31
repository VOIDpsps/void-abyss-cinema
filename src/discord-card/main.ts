// SPDX-License-Identifier: GPL-3.0-only
// Connects the card to Electron. main.ts of the app only calls setupDiscordCard().
import { app, BrowserWindow, ipcMain, net, type IpcMainEvent, type WebContents } from "electron";
import { FORK } from "../fork/identity";
import { getLogger } from "../utils/logger";
import { CARD_IPC } from "./channels";
import { DiscordClient } from "./discord";
import { Remote } from "./remote";
import { CardService } from "./service";
import { Cinemeta } from "./web";

const logger = getLogger("DiscordCard");

export function setupDiscordCard(getWindow: () => BrowserWindow | null): void {
    const fetchImpl = (url: string, init?: RequestInit) => net.fetch(url, init);
    const refresh = () => service.refresh();
    const cinemeta = new Cinemeta(fetchImpl, refresh);
    const observing = process.argv.includes("--test-bridge");

    const service: CardService = new CardService({
        discord: new DiscordClient({ clientId: FORK.DISCORD_CLIENT_ID, log: (level, message) => logger[level](message) }),
        remote: new Remote({ fetchImpl, onChange: refresh, log: (message) => logger.warn(message) }),
        enrich: (s) => cinemeta.enrich(s),
        systemLanguage: () => app.getPreferredSystemLanguages()[0] ?? app.getLocale(),
        windowVisible: () => { const win = getWindow(); return Boolean(win && (win.isVisible() || win.isMinimized())); },
        onCard: (card) => {
            if (observing) getWindow()?.webContents.send(CARD_IPC.SHOWN, card);
        },
    });

    // Only the app's own page may talk to the card
    const watched = new WeakSet<WebContents>();
    const on = (channel: string, handler: (arg: unknown) => void) =>
        ipcMain.on(channel, (event: IpcMainEvent, arg: unknown) => {
            const win = getWindow();
            if (!win || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) return;
            if (!watched.has(event.sender)) {
                watched.add(event.sender);
                win.on("show", () => service.windowShown());
                win.on("hide", () => service.windowHidden());
                event.sender.on("render-process-gone", () => service.pageGone());
                event.sender.on("destroyed", () => service.pageGone());
            }
            handler(arg);
        });
    on(CARD_IPC.ENABLE, (settings) => service.enable(settings));
    on(CARD_IPC.DISABLE, () => service.disable());
    on(CARD_IPC.STATE, (state) => service.setState(state));
    on(CARD_IPC.SESSION, (key) => service.setSession(key));
    ipcMain.handle(CARD_IPC.LANGUAGE, () => app.getPreferredSystemLanguages()[0] ?? app.getLocale());
    app.on("will-quit", () => service.disable());
}
