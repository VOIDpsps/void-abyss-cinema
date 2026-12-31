// SPDX-License-Identifier: GPL-3.0-only
// Main process: the window, the screens and the preview for windowSnap.ts, and the smallest size.
import { BrowserWindow, screen } from "electron";
import { pipController } from "../controllers/pipController";
import { WindowDrag, type Box } from "./windowSnap";

export const MIN = { width: 480, height: 360 };
/**
 * A window without the frame of Windows ignores the smallest size it was given, and one that opens
 * maximized could still be pulled by its sides.
 */
export function keepSize(win: BrowserWindow): void {
    if (win.isMaximized()) win.setResizable(false);
    win.on("will-resize", (event, to) => {
        if (pipController.isPipActive() || (to.width >= MIN.width && to.height >= MIN.height)) return;
        event.preventDefault();
        // As far as it goes, with the side that is not being pulled in its place
        const b = win.getBounds(), width = Math.max(to.width, MIN.width), height = Math.max(to.height, MIN.height);
        win.setBounds({ x: to.x === b.x ? b.x : b.x + b.width - width, y: to.y === b.y ? b.y : b.y + b.height - height, width, height });
    });
}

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
