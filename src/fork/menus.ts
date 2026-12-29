// SPDX-License-Identifier: GPL-3.0-only
// One place for each thing in Settings. Stremio and this app both have a "Player" page and options
// for the same purpose, so:
// - our options for the player, the streaming server and Discord are shown on Stremio's own page
//   about it, below its options, and the menu has a single entry for each;
// - an option of Stremio that does nothing here, or that ours replaces, is hidden. One that the
//   person already changed there stays in sight, so nothing gets stuck.
import { STORAGE_KEYS } from "../constants";

/** Our page -> the page of Stremio that shows it. */
const MERGED: Record<string, string> = { player: "player", server: "streaming", integrations: "integrations" };

export function pageHref(id: string): string {
    return MERGED[id] ? `#/settings/${MERGED[id]}` : `#/settings/enhanced/${id}`;
}

/** Our page that goes with the page of Stremio at this address; "" = none. */
export function mergedAt(hash: string): string {
    const page = /^#\/settings\/([a-z-]+)\/?$/.exec(hash)?.[1];
    return Object.keys(MERGED).find((id) => MERGED[id] === page) ?? "";
}

/** Old addresses of the pages that moved, from links and plugins. */
export function movedTo(hash: string): string | null {
    const id = /^#\/settings\/enhanced\/([a-z]+)/.exec(hash)?.[1];
    return id && MERGED[id] ? pageHref(id) : null;
}

/** data-row of Stremio's settings that are hidden now. */
export function replacedRows(settings: any, theme: string | null, ownController: boolean): string[] {
    return [
        "pause", // the same option is in Player
        "quit", // ours decides: "Close to system tray"
        ...(theme && theme !== "Default" ? ["theme"] : []), // it would change nothing in sight
        ...([undefined, null, 1, 100].includes(settings?.interfaceScale) ? ["zoom"] : []), // General > Interface Zoom
        ...(settings?.playerType ? [] : ["external"]), // Player > External Player
        ...(ownController ? ["gamepad"] : []), // Controller
    ];
}

/** Two links of a chain. */
export const getIntegrationsIcon = (): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="icon"><path d="M3.9 12a3.100 3.100 0 0 1 3.100-3.100h4V7H7a5 5 0 0 0 0 10h4v-1.900H7A3.100 3.100 0 0 1 3.900 12ZM8 13h8v-2H8v2Zm9-6h-4v1.900h4a3.100 3.100 0 0 1 0 6.200h-4V17h4a5 5 0 0 0 0-10Z" style="fill: currentcolor;"></path></svg>`;

function controllerOn(): boolean {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.CONTROLLER_CONFIG) ?? "{}")?.enabled === true;
    } catch {
        return false;
    }
}

function refresh(): void {
    let settings: unknown;
    try {
        settings = JSON.parse(localStorage.getItem("profile") ?? "{}")?.settings;
    } catch { /* as if nothing was changed */ }
    document.documentElement.dataset.voidHide = replacedRows(settings, localStorage.getItem(STORAGE_KEYS.CURRENT_THEME), controllerOn()).join(" ");
}

const ROWS = ["pause", "quit", "theme", "zoom", "external", "gamepad"];
const inSettings = '[class*="settings-content-"]';
const STYLE = `
${ROWS.map((r) => `html[data-void-hide~="${r}"] ${inSettings} [data-row="${r}"], html[data-void-hide~="${r}"] ${inSettings} [data-target="${r}"]`).join(",\n")},
html[data-void-hide~="external"] ${inSettings} section:has([data-row="external"]),
${Object.values(MERGED).map((p) => `${inSettings} a[href="#/settings/${p}"]:not([data-enhanced-item]):not([data-target])`).join(",\n")} { display: none !important; }
.enhanced-merged:not(.enhanced-searching) .enhanced-page-container { display: block; }
.enhanced-merged .enhanced-page { padding-top: 0; }
.enhanced-merged .enhanced-page { padding-left: 0; padding-right: 0; }
.enhanced-merged .enhanced-category { padding-left: 0; padding-right: 0; margin-left: 0; margin-right: 0; }
.enhanced-merged .enhanced-toggle.checked { background-color: var(--void-switch, var(--action-background-color, var(--primary-accent-color))); }
.enhanced-merged .enhanced-page > .enhanced-head, .enhanced-merged .enhanced-page > .enhanced-back-link,
.enhanced-merged .enhanced-category-heading { display: none; }
#enhanced[data-show="integrations"] > .enhanced-category:not([data-category="integrations"]) { display: none; }
${inSettings}:has(#voidDiscordRow) .void-discord-main { display: none; }
`;

export function setupMenus(): void {
    const style = document.createElement("style");
    style.textContent = STYLE;
    document.head.append(style);
    window.addEventListener("hashchange", refresh);
    window.addEventListener("stremio-enhanced-profile-changed", refresh);
    refresh();
}
