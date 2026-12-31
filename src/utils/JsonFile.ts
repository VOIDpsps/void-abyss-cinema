// SPDX-License-Identifier: GPL-3.0-only
// Lists that must survive the PC turning off in the middle of a save.
import { existsSync, readFileSync, renameSync, writeFileSync } from "fs";

/** The old file stays whole until the new one is on the disk. */
export function writeJson(path: string, value: unknown): void {
    const text = JSON.stringify(value, null, 2), temporary = `${path}.new`;
    writeFileSync(temporary, text, { flush: true });
    try {
        renameSync(temporary, path);
    } catch {
        // On Windows another program may be reading it
        writeFileSync(path, text, { flush: true });
    }
}

/** Null if there is no file. One that cannot be understood is kept as ".bak", because the next save would replace it. */
export function readJson(path: string): unknown {
    if (!existsSync(path)) return null;
    const text = readFileSync(path, "utf-8");
    try {
        return JSON.parse(text);
    } catch (err) {
        writeFileSync(`${path}.bak`, text);
        throw err;
    }
}
