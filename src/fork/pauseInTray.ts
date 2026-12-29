// SPDX-License-Identifier: GPL-3.0-only
// Closing the window to the tray pauses the video: the original only hides the window, and the
// sound goes on. Minimizing is not touched (Stremio has its own setting, "Pause on minimize").
import { ipcRenderer } from "electron";
import { pausePlayer, readPosition } from "../preload/ui/playerPosition";
import { IN_TRAY } from "./tray";

export function setupPauseInTray(): void {
    let waiting: ReturnType<typeof setInterval> | undefined;
    const position = () => (location.hash.startsWith("#/player") && !document.pictureInPictureElement ? readPosition() : null);

    ipcRenderer.on(IN_TRAY, (_event, inTray: boolean) => {
        clearInterval(waiting);
        if (!inTray) return;
        const now = position();
        if (now) {
            // Only once: whoever resumes from the tray (media keys) wants to listen
            if (!now.paused) pausePlayer();
            return;
        }
        // Still loading: pause it when it starts
        waiting = setInterval(() => {
            if (position()?.paused !== false) return;
            clearInterval(waiting);
            pausePlayer();
        }, 500);
    });
}
