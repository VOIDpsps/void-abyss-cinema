// SPDX-License-Identifier: GPL-3.0-only
// The download of the video that is playing, in the menu of the player: how far it is, pausing it
// and canceling it, without leaving the video. The page with all of them is in Settings > Downloads.
import type { DownloadProgress, StreamContext } from "../interfaces/Downloads";
import { downloadsAPI } from "../preload/api/downloads";
import { createConfirmButton, describe } from "../preload/ui/settings/downloadRowControls";
import { createButton } from "../components/ui-controls/uiControls";
import { createDownloadRequest } from "../utils/StreamDownload";
import { isSameStream } from "../utils/StreamKey";

const STYLE = `
.void-dl{overflow:visible;margin-bottom:.5rem;color:var(--foreground-color-primary,#fff)}
.void-dl > *{overflow:visible}
.void-dl progress{display:block;width:calc(100% - 2rem);height:.35rem;margin:.75rem 1rem .5rem;appearance:none;border:0;border-radius:1rem;background:var(--surface-background-color,rgba(255,255,255,.15));overflow:hidden}
.void-dl progress::-webkit-progress-bar{background:transparent}
.void-dl progress::-webkit-progress-value{border-radius:1rem;background:var(--accent-color,#7b5bf5)}
.void-dl-words{padding:0 1rem;font-size:.95rem;line-height:1.4}
.void-dl-actions{display:flex;flex-wrap:wrap;gap:.5rem;padding:.6rem 1rem}
.void-dl-actions .enhanced-button{margin:0;padding:.5rem 1rem;width:auto;min-width:0;height:auto;border-radius:2rem;font-size:.95rem;background:var(--surface-background-color,rgba(255,255,255,.12))}
.void-dl-actions .is-confirming{color:#fff;background:#b3261e}
`;

/** Of the menu that is open: each time it opens, the one before stops listening. */
let stopLast: (() => void) | null = null;

/** `option` is "Download to folder", which gives its place to this while there is a download. */
export function followInPlayer(option: HTMLElement, context: StreamContext): void {
    const request = createDownloadRequest(context, null);
    if (!request) return;
    const box = document.createElement("div"), style = document.createElement("style"), bar = document.createElement("progress");
    const words = document.createElement("div"), actions = document.createElement("div");
    box.className = "void-dl";
    box.hidden = true;
    words.className = "void-dl-words";
    actions.className = "void-dl-actions";
    bar.setAttribute("aria-label", "Downloads");
    style.textContent = STYLE;
    box.append(style, bar, words, actions);
    // The keys of the player must not act while a button here has the focus
    for (const type of ["keydown", "keyup"]) box.addEventListener(type, (e) => { if ((e as KeyboardEvent).key !== "Escape") e.stopPropagation(); });
    option.after(box);

    let kind = "", seen = 0, at = 0, speed: number | null = null;
    const show = (next: string, text: string, buttons: () => HTMLElement[]) => {
        box.hidden = !next;
        option.style.display = next ? "none" : "";
        words.textContent = text;
        // Only when they change, so they keep the focus and the question before canceling
        if (kind !== next) actions.replaceChildren(...buttons());
        kind = next;
    };
    const saved = async () => {
        const file = (await downloadsAPI.getAllDownloaded()).find((f) => f.videoId === request.meta?.videoId && f.source && isSameStream(f.source, request.source));
        bar.hidden = true;
        show(file ? "saved" : "", file ? "Downloaded" : "", () => file ? [createButton({ label: "Show in Folder", onClick: () => void downloadsAPI.showDownload(file.path) })] : []);
    };
    const update = (d: DownloadProgress) => {
        if (d.state === "completed" || d.state === "cancelled") return void saved();
        const now = performance.now();
        if (d.state !== "progressing" || d.received < seen) speed = null;
        else if (at && now - at > 400) speed = speed === null ? (d.received - seen) / (now - at) * 1000 : speed * 0.75 + (d.received - seen) / (now - at) * 250;
        if (d.state !== "progressing") at = 0;
        else if (!at || now - at > 400) { at = now; seen = d.received; }
        bar.hidden = d.state === "failed";
        if (d.total) { bar.max = d.total; bar.value = d.received; } else bar.value = 0;
        const next = d.state === "failed" || d.state === "paused" ? d.state : "running";
        show(next, describe(d, speed), () => next === "failed"
            ? [createButton({ label: "Retry", onClick: () => void downloadsAPI.retryDownload(d.id) }), createButton({ label: "Remove", onClick: async () => { if (await downloadsAPI.removeFailedDownload(d.id)) await saved(); } })]
            : [
                createButton({ label: next === "paused" ? "Resume" : "Pause", onClick: () => void (next === "paused" ? downloadsAPI.resumeDownload(d.id) : downloadsAPI.pauseDownload(d.id)) }),
                createConfirmButton("Cancel", "Cancel download?", async () => { await downloadsAPI.cancelDownload(d.id); }),
            ]);
    };
    stopLast?.();
    const stop = stopLast = downloadsAPI.onDownloadProgress((d) => {
        if (!box.isConnected) stop();
        else if (d.id === request.id) update(d);
    });
    void downloadsAPI.getDownloads().then((all) => {
        const mine = all.find((d) => d.id === request.id);
        return mine ? update(mine) : saved();
    }).catch(() => { /* the option stays */ });
}
