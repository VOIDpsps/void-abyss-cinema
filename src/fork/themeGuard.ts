// SPDX-License-Identifier: GPL-3.0-only
// A theme can cover the settings and leave no way back to turn it off. Two protections: the tray menu
// always offers the default theme, and themes known to break without a plugin ask for it first.
import type { BrowserWindow, MenuItemConstructorOptions } from "electron";
import { t } from "../i18n/translate";

export const DEFAULT_THEME = "fork:default-theme";

/** Theme file -> plugin files it does not work without, and does not declare in "@requirements". */
const UNDECLARED: Record<string, string[]> = {
    "liquid-glass.theme.css": ["horizontal-navigation.plugin.js"], // Modern Glass: an invisible bar covers the settings
};

export function requirementsOf(theme: string, declared: string[] | undefined): string[] {
    return [...new Set([...(declared ?? []), ...(UNDECLARED[theme] ?? [])])];
}

/** Main process: item of the tray menu. */
export function defaultThemeItem(getWindow: () => BrowserWindow | null, show: () => void): MenuItemConstructorOptions {
    return {
        label: t("Use the Default Theme"),
        click: () => {
            show();
            const win = getWindow();
            if (win && !win.isDestroyed()) win.webContents.send(DEFAULT_THEME);
        },
    };
}
