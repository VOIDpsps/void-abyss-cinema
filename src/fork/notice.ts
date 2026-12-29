// SPDX-License-Identifier: GPL-3.0-only
import { shell } from "electron";
import { FORK } from "./identity";

/** Shown under the original author's credit in Settings: who made the fork and that it is unofficial. */
export function createForkNotice(): HTMLElement {
    const notice = document.createElement("div");
    notice.style.cssText = "margin-top:8px;font-size:0.75rem;line-height:1.4;opacity:0.7;white-space:normal;";

    const link = document.createElement("a");
    link.href = FORK.REPO_URL;
    link.rel = "noreferrer";
    link.className = "enhanced-nav-footer-link";
    link.textContent = FORK.AUTHOR;
    link.addEventListener("click", (e) => {
        e.preventDefault();
        shell.openExternal(FORK.REPO_URL).catch(() => {});
    });

    notice.append(
        `${FORK.NAME} by `,
        link,
        ", a fork of Stremio Enhanced. Not affiliated with or endorsed by Stremio or Discord.",
    );
    return notice;
}
