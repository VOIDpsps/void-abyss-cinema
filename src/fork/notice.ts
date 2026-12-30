// SPDX-License-Identifier: GPL-3.0-only
import { shell } from "electron";
import { FORK } from "./identity";

/** Shown under our credit in Settings: whose work this one starts from, and that it is unofficial. */
export function createForkNotice(): HTMLElement {
    const notice = document.createElement("div");
    notice.style.cssText = "margin:8px 1.25rem 0;font-size:0.75rem;line-height:1.4;opacity:0.7;white-space:normal;";

    const link = (text: string, url: string) => {
        const a = document.createElement("a");
        a.href = url;
        a.rel = "noreferrer";
        a.className = "enhanced-nav-footer-link";
        a.style.cssText = "margin:0 !important;padding:0 !important;white-space:nowrap;";
        a.textContent = text;
        a.addEventListener("click", (e) => {
            e.preventDefault();
            shell.openExternal(url).catch(() => {});
        });
        return a;
    };

    const line = (...parts: (string | Node)[]) => {
        const div = document.createElement("div");
        div.style.cssText = "margin-top:4px;font-size:inherit;line-height:inherit;"; // Stremio sets both on what is in its menu
        div.append(...parts);
        return div;
    };
    notice.append(
        line("An improved version of Stremio Enhanced, created by ", link("REVENGE977", "https://github.com/REVENGE977/stremio-enhanced")),
        line("Not affiliated with or endorsed by Stremio or Discord. ", link("Privacy", FORK.PRIVACY_URL)),
    );
    return notice;
}
