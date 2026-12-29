// SPDX-License-Identifier: GPL-3.0-only
// Page side: the fonts of the app for the preview and for the subtitles the page draws, and
// "Pause when minimized" on by default.
import { readFile } from "fs/promises";
import { join } from "path";
import { createToggleOption } from "../components/ui-controls/uiControls";
import { isPauseOnMinimizeEnabled, setPauseOnMinimizeEnabled } from "../preload/ui/pauseOnMinimize";
import Helpers from "../utils/Helpers";
import { getLogger } from "../utils/logger";
import { BUNDLED_FONTS, fontsDir } from "./fonts";

const logger = getLogger("Subtitles");

export async function loadBundledFonts(): Promise<void> {
    for (const [family, files] of Object.entries(BUNDLED_FONTS)) {
        for (const [weight, file] of Object.entries(files)) {
            try {
                const face = new FontFace(family, new Uint8Array(await readFile(join(fontsDir(false), file))), { weight });
                document.fonts.add(await face.load());
            } catch (err) {
                logger.warn(`Font ${file} could not be loaded: ${err}`);
            }
        }
    }
}

/** With the embedded player, Stremio only has this option in "Playback and app". */
export function createPauseOption(): HTMLElement {
    const option = createToggleOption({
        id: "pauseonminimizeToggle",
        label: "Pause When Minimized",
        description: "Pause playback when the window is minimized or hidden to the tray, and resume it when the window is back.",
        checked: isPauseOnMinimizeEnabled(),
        onChange: (on) => { setPauseOnMinimizeEnabled(on).catch(() => option.setChecked(!on)); },
    });
    return option.row;
}

const DEFAULT_KEY = "voidPauseDefault"; // accounts that already got the default
/** Stremio leaves it off. Here it starts on, once per account: whoever turns it off keeps it off. */
export async function pauseByDefault(): Promise<void> {
    try {
        // From Stremio's core: a guest who never changed anything has no saved profile yet
        const state = await Helpers._eval(`Promise.resolve(core.getState("ctx")).then((c) => ({ on: c.profile.settings.pauseOnMinimize, account: c.profile.auth?.user?._id ?? "guest" }))`) as { on?: boolean; account?: string } | null;
        if (typeof state?.on !== "boolean") return;
        const account = String(state.account);
        const done: string[] = JSON.parse(localStorage.getItem(DEFAULT_KEY) ?? "[]");
        if (done.includes(account)) return;
        if (!state.on) await setPauseOnMinimizeEnabled(true);
        localStorage.setItem(DEFAULT_KEY, JSON.stringify([...done, account]));
    } catch (err) {
        logger.warn(`Could not turn on "pause when minimized": ${err}`);
    }
}
