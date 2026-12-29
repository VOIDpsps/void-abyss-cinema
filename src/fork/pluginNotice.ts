// SPDX-License-Identifier: GPL-3.0-only
/** Translated like the rest of the page (src/i18n/settings.ts). */
export const PLUGIN_NOTICE = "Plugins are made by the community and can reach everything in the app, including your Stremio account. Only install the ones you trust.";

export function createPluginNotice(): HTMLElement {
    const notice = document.createElement("div");
    notice.className = "void-plugin-notice";
    notice.setAttribute("role", "note");
    notice.style.cssText = "margin:0 0 1rem;padding:.75rem 1rem;border-radius:.75rem;font-size:.9rem;line-height:1.45;color:var(--primary-foreground-color);background:var(--overlay-color,rgba(255,255,255,.06));border-left:3px solid #e0a83a";
    notice.textContent = PLUGIN_NOTICE;
    return notice;
}
