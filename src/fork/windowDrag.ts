// SPDX-License-Identifier: GPL-3.0-only
// Main process: the window, the screens and the preview for windowSnap.ts.
import { BrowserWindow, screen } from "electron";
import { pipController } from "../controllers/pipController";
import { WindowDrag, type Box } from "./windowSnap";

let shown: BrowserWindow | null = null;

/** A plain colored pane that lets the pointer through and never takes the focus. */
function preview(box: Box | null): void {
    if (!box) {
        if (shown && !shown.isDestroyed()) shown.destroy();
        shown = null;
        return;
    }
    if (!shown || shown.isDestroyed()) {
        shown = new BrowserWindow({
            ...box, show: false, frame: false, thickFrame: false, focusable: false, skipTaskbar: true, resizable: false,
            hasShadow: false, alwaysOnTop: true, backgroundColor: "#8a8a94", opacity: 0.35, webPreferences: { sandbox: true },
        });
        shown.setIgnoreMouseEvents(true);
        shown.showInactive();
    }
    shown.setBounds(box);
}

let drag: { win: BrowserWindow; it: WindowDrag } | null = null;

export function dragOf(win: BrowserWindow): WindowDrag {
    if (drag?.win !== win) {
        drag = { win, it: new WindowDrag(win, { pointer: () => screen.getCursorScreenPoint(), display: (p) => screen.getDisplayNearestPoint(p), preview }, () => !pipController.isPipActive() && win.isMaximizable()) };
        win.once("closed", () => { preview(null); drag = null; });
    }
    return drag.it;
}
