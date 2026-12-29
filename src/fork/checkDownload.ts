// SPDX-License-Identifier: GPL-3.0-only
import { createHash } from "crypto";
import { createReadStream, rmSync } from "fs";
import { getLogger } from "../utils/logger";
import { parseSha256Digest } from "../utils/updateDownload";

/** Before running an installer from GitHub: it has to be the file GitHub says it is. */
export async function checkDownload(path: string, digest: unknown): Promise<void> {
    const expected = parseSha256Digest(digest);
    if (!expected) { // releases older than mid-2025
        getLogger("Download").warn("GitHub has no checksum for this file.");
        return;
    }
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(path)) hash.update(chunk);
    if (hash.digest("hex") === expected) return;
    rmSync(path, { force: true });
    throw new Error("The downloaded file is not the one published");
}
