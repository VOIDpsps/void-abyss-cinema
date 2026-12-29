// SPDX-License-Identifier: GPL-3.0-only
import { shell } from "electron";
import { FORK } from "./identity";

/** Shown under the original author's credit in Settings: who made the fork and that it is unofficial. */
export function createForkNotice(): HTMLElement {
    const notice = document.createElement("div");
    notice.style.cssText = "margin-top:8px;font-size:0.75rem;line-height:1.4;opacity:0.7;white-space:normal;";

    const link = (text: string, url: string) => {
        const a = document.createElement("a");
        a.href = url;
        a.rel = "noreferrer";
        a.className = "enhanced-nav-footer-link";
        a.textContent = text;
        a.addEventListener("click", (e) => {
            e.preventDefault();
            shell.openExternal(url).catch(() => {});
        });
        return a;
    };

    notice.append(
        `${FORK.NAME} by `,
        link(FORK.AUTHOR, FORK.REPO_URL),
        ", a fork of Stremio Enhanced. Not affiliated with or endorsed by Stremio or Discord. ",
        link("Privacy", FORK.PRIVACY_URL),
    );
    return notice;
}
