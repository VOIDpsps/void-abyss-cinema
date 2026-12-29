// SPDX-License-Identifier: GPL-3.0-only
// Page side of the Discord card. The card itself lives in the main process (src/discord-card);
// this class keeps the name and the calls the rest of the original app uses.
import { ipcRenderer } from "electron";
import { CARD_IPC } from "../discord-card/channels";
import type { CardState } from "../discord-card/card";
import type { Activity } from "../discord-card/discord";
import { parseSettings, SETTINGS_KEY, type CardSettings } from "../discord-card/settings";

class DiscordPresence {
    private static enabled = false;
    private static observer: ((activity: Activity | null) => void) | null = null;

    /** Test bridge only: every card sent to Discord. */
    public static onActivity(cb: ((activity: Activity | null) => void) | null): void {
        if (!this.observer && cb) {
            ipcRenderer.on(CARD_IPC.SHOWN, (_event, activity: Activity | null) => this.observer?.(activity));
        }
        this.observer = cb;
    }

    public static settings(): CardSettings {
        return parseSettings(localStorage.getItem(SETTINGS_KEY));
    }

    /** Saves the settings and applies them right away. */
    public static saveSettings(change: Partial<CardSettings>): void {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...this.settings(), ...change }));
        if (this.enabled) this.start();
    }

    public static start(override: Partial<CardSettings> = {}): void {
        this.enabled = true;
        ipcRenderer.send(CARD_IPC.ENABLE, { ...this.settings(), ...override });
        this.syncSession();
    }

    public static stop(): void {
        this.enabled = false;
        ipcRenderer.send(CARD_IPC.DISABLE);
    }

    public static update(state: CardState): void {
        ipcRenderer.send(CARD_IPC.STATE, state);
    }

    /** Hands over the Stremio session only while "other devices" is on; it is kept in memory only. */
    public static syncSession(): void {
        if (!this.enabled || !this.settings().otherDevices) return;
        let key = "";
        try {
            const profile = JSON.parse(localStorage.getItem("profile") ?? "null");
            if (typeof profile?.auth?.key === "string") key = profile.auth.key;
        } catch {
            // Unreadable profile: treated as signed out
        }
        ipcRenderer.send(CARD_IPC.SESSION, key);
    }
}

export default DiscordPresence;
