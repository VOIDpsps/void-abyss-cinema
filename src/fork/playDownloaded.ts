// SPDX-License-Identifier: GPL-3.0-only
// With the HTML5 player, Stremio's page asks for the video itself (or asks the streaming server to convert it), so a
// downloaded one came from the network anyway. This changes the address of those requests to the file on this PC.
import DownloadLibrary from "../utils/DownloadLibrary";

/** The address of the file, when `url` is a video that was downloaded, or a request to convert one. Null: leave it. */
export function fromThisPc(url: string, find: (url: string) => string | null): string | null {
    const local = find(url);
    if (local) return local;
    // Asking what is in a video, and converting it: /hlsv2/probe and /hlsv2/<id>/...
    if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+\/hlsv2\//.test(url) || !url.includes("mediaURL=")) return null;
    const asked = new URL(url), media = asked.searchParams.get("mediaURL"), file = media && find(media);
    if (!file) return null;
    asked.searchParams.set("mediaURL", file);
    return asked.href;
}

/** /<torrent>/<file>/stats.json and the like are questions about a video, and not the video. */
const ABOUT_A_TORRENT = /^https?:\/\/[^/]+\/[a-f0-9]{40,64}\/-?\d+\/[^?#]/i;
export const find = (url: string): string | null => (ABOUT_A_TORRENT.test(url) ? null : DownloadLibrary.getByStreamUrlSync(url)?.playUrl ?? null);

let started = false;

/** Used by src/utils/webRequestHook.ts, where everything that changes a request goes through. */
export const downloadedVideos = {
    /** Only with the HTML5 player: the other one finds the file by itself. `install` sets the addresses again. */
    start(install: () => void): void {
        if (started) return;
        started = true;
        install();
        DownloadLibrary.onChange(install);
    },

    /** The addresses to look at: the streaming server, and the sites of what was downloaded. Everything else is not touched. */
    addresses(): string[] {
        if (!started) return [];
        const sites = DownloadLibrary.sources().flatMap(({ url }) => {
            try { return /^https?:/.test(url ?? "") ? [`${new URL(url!).protocol}//${new URL(url!).hostname}/*`] : []; } catch { return []; }
        });
        return [...new Set(["http://127.0.0.1/*", "http://localhost/*", ...sites])];
    },

    getRedirectUrl(method: string, url: string): string | null {
        const file = started && (method === "GET" || method === "HEAD") ? fromThisPc(url, find) : null;
        return file === url ? null : file;
    },
};
