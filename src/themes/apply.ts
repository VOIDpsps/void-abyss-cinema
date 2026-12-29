// SPDX-License-Identifier: GPL-3.0-only
// Puts one of the app's own themes on the page. Stremio marks its root element with the scheme of
// *its* theme (light logos, scrims) and with holiday decoration; while ours is on, ours decides.
import { isOwnTheme, modeOf, themeCss } from "./palettes";

const STYLE_ID = "activeTheme"; // the same element the other themes use, so they replace each other
const root = () => document.documentElement;
let theirs: { scheme?: string; seasonal: boolean } | null = null;
let watcher: MutationObserver | null = null;

/** The element of an own theme, or null when `theme` is not one of ours. */
export function ownThemeElement(theme: string): HTMLStyleElement | null {
    if (!isOwnTheme(theme)) return null;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = themeCss(theme);
    return style;
}

/** Call after every change of theme, with the theme now in use. */
export function syncScheme(theme: string): void {
    watcher?.disconnect();
    watcher = null;
    const el = root();
    if (!isOwnTheme(theme)) {
        if (theirs) {
            if (theirs.scheme) el.dataset.colorScheme = theirs.scheme;
            else delete el.dataset.colorScheme;
            el.toggleAttribute("data-seasonal", theirs.seasonal);
        }
        theirs = null;
        return;
    }
    const mode = modeOf(theme);
    theirs ??= { scheme: el.dataset.colorScheme, seasonal: el.hasAttribute("data-seasonal") };
    const enforce = () => {
        el.dataset.colorScheme = mode;
        el.removeAttribute("data-seasonal");
    };
    enforce();
    const options = { attributes: true, attributeFilter: ["data-color-scheme", "data-seasonal"] };
    watcher = new MutationObserver(() => {
        // Stremio changed its own theme meanwhile: remember that for later, keep ours
        theirs = { scheme: el.dataset.colorScheme, seasonal: el.hasAttribute("data-seasonal") };
        watcher?.disconnect();
        enforce();
        watcher?.observe(el, options);
    });
    watcher.observe(el, options);
}
