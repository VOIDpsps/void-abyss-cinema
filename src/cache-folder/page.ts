// SPDX-License-Identifier: GPL-3.0-only
// The option in Settings > Streaming Server. Its texts are translated like the original's (src/i18n).
import { ipcRenderer } from "electron";
import { CLASSES } from "../constants";
import { createButton, createOptionRow } from "../components/ui-controls/uiControls";
import { reloadServer } from "../preload/setup/initialization";
import Helpers from "../utils/Helpers";
import type { CacheChange, CacheFolder } from "./main";

const IPC = { GET: "cache-folder:get", CHOOSE: "cache-folder:choose", RESET: "cache-folder:reset" }; // the ones in main.ts

export function createCacheFolderRow(): HTMLElement {
    const row = createOptionRow({ id: "voidCacheFolder", label: "Streaming Cache Folder", description: "Checking location...", hidden: true });
    row.style.marginTop = "0.75rem";
    const description = row.querySelector<HTMLElement>(".enhanced-option-description")!;
    description.style.overflowWrap = "anywhere";

    /** Returns whether there was something to show. */
    const refresh = async (): Promise<boolean> => {
        const now = await ipcRenderer.invoke(IPC.GET).catch(() => null) as CacheFolder | null;
        row.style.display = now ? "" : "none";
        if (!now) return false;
        description.textContent = now.free === null
            ? `What you stream is kept for a while in ${now.folder}`
            : `What you stream is kept for a while in ${now.folder} (${(now.free / 1024 ** 3).toFixed(1)} GB free)`;
        reset.style.display = now.isDefault ? "none" : "";
        return true;
    };
    const change = (channel: string) => async () => {
        const result = await ipcRenderer.invoke(channel) as CacheChange;
        if (result.ok) await reloadServer(); // or Stremio would send the old folder back with its next change
        else if (result.error) void Helpers.createToast("cache-folder-error", "Can't Use This Folder", result.error, "fail", 4000);
        await refresh();
    };

    const content = document.createElement("div");
    content.className = CLASSES.CONTENT;
    content.style.flexWrap = "wrap";
    const reset = createButton({ id: "voidCacheFolderReset", label: "Reset to Default", title: "Reset to Default", onClick: change(IPC.RESET) });
    content.append(createButton({ id: "voidCacheFolderChange", label: "Change Folder", title: "Choose Cache Folder", onClick: change(IPC.CHOOSE) }), reset);
    row.append(content);

    // The server may still be starting, and the page may outlive a visit to it
    let looking = false;
    const look = async () => {
        if (looking) return;
        looking = true;
        for (let i = 0; i < 15 && !await refresh(); i++) {
            await new Promise((done) => setTimeout(done, 2000));
            if (!row.isConnected) break;
        }
        looking = false;
    };
    const onPage = () => {
        if (!row.isConnected) window.removeEventListener("hashchange", onPage);
        else if (location.hash.includes("/settings/")) void look();
    };
    window.addEventListener("hashchange", onPage);
    void look();
    return row;
}
