// SPDX-License-Identifier: GPL-3.0-only
// Closing the window to the tray pauses the video: the original only hides the window, and the
// sound goes on. With Stremio's own "Pause when minimized" turned on, the original does more: it
// also resumes when the window is back, so a video that is already playing is left to it.
import { ipcRenderer } from "electron";
import { isPauseOnMinimizeEnabled } from "../preload/ui/pauseOnMinimize";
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
            if (!now.paused && !isPauseOnMinimizeEnabled()) pausePlayer();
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
