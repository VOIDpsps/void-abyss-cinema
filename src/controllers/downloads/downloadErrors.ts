// SPDX-License-Identifier: GPL-3.0-only
// What the user reads when a download fails, instead of the words of Node.
export const LOST = "The connection was lost. Retry goes on from where it stopped.";
export const EMPTY = "The source sent an empty file";
export const NO_PEERS = "No one is sharing this torrent right now";

const NETWORK = /^(ECONN|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ENETUNREACH|EHOSTUNREACH|EPIPE|UND_ERR)/;

/** Whether it may work by itself in a while: no connection, or the server in the middle has not come up yet. */
export function mayPass(err: unknown): boolean {
    const { message = "", code, cause } = (err ?? {}) as { message?: string; code?: string; cause?: { code?: string } };
    return message === "terminated" || message === "fetch failed" || message === LOST || message === "Stremio streaming server is not running" ||
        /^HTTP 5\d\d$|\(HTTP 5\d\d\)$/.test(message) || NETWORK.test(cause?.code ?? code ?? "");
}

export function forUser(err: unknown): string {
    const { message = String(err), code, cause } = (err ?? {}) as { message?: string; code?: string; cause?: { code?: string } };
    const status = /^HTTP (\d+)$/.exec(message)?.[1];
    if (status) return `The source refused the file (HTTP ${status})`;
    if (code === "ENOSPC") return "The disk is full";
    if (message === "terminated" || message === "fetch failed" || NETWORK.test(cause?.code ?? code ?? "")) return LOST;
    return message;
}
