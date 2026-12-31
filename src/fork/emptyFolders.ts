// SPDX-License-Identifier: GPL-3.0-only
// A download makes a folder for the film, or for the series and the season. When nothing is left in them, they go too.
import { lstatSync, rmdirSync } from "fs";
import { basename, dirname, resolve } from "path";
import { getLogger } from "../utils/logger";
import { isInsideOrEqual } from "../utils/TrustedPaths";

// Windows may keep a file that was just deleted for a moment, while something else still has it open
const AGAIN_MS = [1_000, 5_000];

/**
 * Deletes the folders of `file` that are empty, from the inside out and never `root` itself, which is the folder the
 * person chose. `inUse` says whether another download is about to write there.
 */
export function removeEmptyFolders(file: string, root: string, inUse: (folder: string) => boolean, again = AGAIN_MS): void {
    const top = resolve(root);
    for (let folder = dirname(resolve(file)); folder !== top && isInsideOrEqual(folder, top); folder = dirname(folder)) {
        if (inUse(folder)) return;
        try {
            if (!lstatSync(folder).isDirectory()) return; // a link to somewhere else is not ours
            rmdirSync(folder); // only works on an empty one
        } catch (err) {
            if ((err as NodeJS.ErrnoException).code === "ENOENT") continue; // was never made
            const [wait, ...rest] = again;
            if (wait !== undefined) setTimeout(() => removeEmptyFolders(file, root, inUse, rest), wait).unref();
            else getLogger("Download").info(`Kept ${folder}: ${(err as Error).message}`);
            return;
        }
    }
}

/** The folder in which `names` (the outer one first) were made for this file; null when it is somewhere else by now. */
export function rootOf(file: string, names: string[]): string | null {
    let folder = dirname(resolve(file));
    for (const name of [...names].reverse()) {
        if (basename(folder) !== name) return null;
        folder = dirname(folder);
    }
    return folder;
}
