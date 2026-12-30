// SPDX-License-Identifier: GPL-3.0-only
// Our icon where Stremio's page shows its own as the symbol of the app: the corner of every page, a
// video that is loading and the update of the page. The sign-in keeps Stremio's logo, because that is
// whose account it is, and so do the notices its team sends.
import { nativeImage, webFrame } from "electron";
import { join } from "path";

const PLACES = [
    '[class*="horizontal-nav-bar-container"] > [class*="logo-container"] > img[class*="logo"]',
    'a[class*="brand"][href="#/"] > img[class*="symbol"]', // the floating menu Stremio gives its supporters
    '[class*="buffering"] > img[class*="fallback"]',
    '[class*="web-update-screen"] > img[class*="logo"]',
];

export function setupSymbol(): void {
    const icon = nativeImage.createFromPath(join(__dirname, "..", "..", "images", "icon.png"));
    if (icon.isEmpty()) return; // Stremio's stays
    const picture = icon.resize({ width: 256, height: 256, quality: "best" }).toDataURL();
    // Wins over the symbols of Stremio's holiday themes too
    webFrame.insertCSS(`${PLACES.join(",")}{content:url("${picture}")!important}`);
}
