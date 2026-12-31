// SPDX-License-Identifier: GPL-3.0-only
// Moving the window by our own title bar, which only exists with "transparent window" on. Electron
// makes such a window without the frame that Windows needs to snap it, so the snapping is done here:
// the sides give half of the screen, the corners a quarter, the top maximizes, and a maximized window
// comes loose when it is dragged. The geometry has no Electron in it, for the tests.

export interface Point { x: number; y: number }
export interface Box extends Point { width: number; height: number }
export type Zone = "max" | "left" | "right" | "top-left" | "top-right" | "bottom-left" | "bottom-right";

const EDGE = 8; // from the side of the screen
const CORNER = 0.12; // part of the height of the screen, up and down, where a side counts as a corner
const STARTS = 4; // less than this is a click
const BAR = 40; // height of the title bar

/** `screen` is the whole display, because the pointer goes over the taskbar too. */
export function zoneAt(p: Point, screen: Box): Zone | null {
    const left = p.x - screen.x < EDGE, right = screen.x + screen.width - 1 - p.x < EDGE;
    const up = p.y - screen.y, corner = screen.height * CORNER;
    if (left || right) {
        const side = left ? "left" : "right";
        return up < corner ? `top-${side}` : up > screen.height - corner ? `bottom-${side}` : side;
    }
    return up < EDGE ? "max" : null;
}

/** `area` is the display without the taskbar. */
export function boxOf(zone: Zone, area: Box): Box {
    if (zone === "max") return { ...area };
    const w = Math.floor(area.width / 2), h = Math.floor(area.height / 2);
    const right = zone.endsWith("right"), half = zone === "left" || zone === "right", bottom = zone.startsWith("bottom");
    return {
        x: area.x + (right ? w : 0), y: area.y + (bottom ? h : 0),
        width: right ? area.width - w : w, height: half ? area.height : bottom ? area.height - h : h,
    };
}

/** Where a window goes when it comes loose under the pointer: the same place along the title bar. */
export function looseUnder(p: Point, from: Box, size: { width: number; height: number }): Box {
    const along = Math.min(Math.max((p.x - from.x) / from.width, 0), 1);
    return { x: Math.round(p.x - along * size.width), y: Math.round(p.y - Math.min(Math.max(p.y - from.y, 0), BAR - 1)), ...size };
}

export interface DragWindow {
    getBounds(): Box;
    setBounds(box: Box): void;
    getNormalBounds(): Box;
    isMaximized(): boolean;
    maximize(): void;
    unmaximize(): void;
}
export interface DragScreen {
    pointer(): Point;
    display(p: Point): { bounds: Box; workArea: Box };
    /** Shows where the window would go; null hides it. */
    preview(box: Box | null): void;
}

const same = (a: Box, b: Box) => a.x === b.x && a.y === b.y && Math.abs(a.width - b.width) < 3 && Math.abs(a.height - b.height) < 3;

export class WindowDrag {
    private now: { first: Point; bounds: Box; moving: boolean; dx: number; dy: number; width: number; height: number; zone: Zone | null } | null = null;
    private snapped: { box: Box; before: { width: number; height: number } } | null = null;

    constructor(private readonly win: DragWindow, private readonly screen: DragScreen, private readonly snaps: () => boolean = () => true) {}

    start(): void {
        const first = this.screen.pointer(), bounds = this.win.getBounds();
        this.now = { first, bounds, moving: false, dx: first.x - bounds.x, dy: first.y - bounds.y, width: bounds.width, height: bounds.height, zone: null };
    }

    move(): void {
        const d = this.now;
        if (!d) return;
        const p = this.screen.pointer();
        if (!d.moving) {
            if (Math.hypot(p.x - d.first.x, p.y - d.first.y) < STARTS) return;
            d.moving = true;
            const maximized = this.win.isMaximized();
            const before = maximized ? { ...this.win.getNormalBounds() } : this.snapped && same(this.snapped.box, d.bounds) ? this.snapped.before : null;
            if (before) {
                // It can come from a larger screen, or have been left across two of them
                const { workArea } = this.screen.display(d.first);
                before.width = Math.min(before.width, workArea.width);
                before.height = Math.min(before.height, workArea.height);
                const loose = looseUnder(d.first, d.bounds, { width: before.width, height: before.height });
                if (maximized) this.win.unmaximize();
                Object.assign(d, { dx: d.first.x - loose.x, dy: d.first.y - loose.y, width: loose.width, height: loose.height });
            }
            this.snapped = null;
        }
        // The size is always given: otherwise a transparent window grows with each move when Windows scales the screen
        this.win.setBounds({ x: Math.round(p.x - d.dx), y: Math.round(p.y - d.dy), width: d.width, height: d.height });
        const { bounds, workArea } = this.screen.display(p);
        const zone = this.snaps() ? zoneAt(p, bounds) : null;
        if (zone !== d.zone) this.screen.preview(zone && boxOf(zone, workArea));
        d.zone = zone;
    }

    /** `drop`: the button was released. Otherwise the drag was interrupted, and the window stays where it is. */
    end(drop: boolean): void {
        const d = this.now;
        this.now = null;
        if (!d?.moving) return;
        this.screen.preview(null);
        if (!drop || !d.zone) return;
        const p = this.screen.pointer(), { workArea } = this.screen.display(p);
        if (d.zone === "max") {
            // Back inside first, so that the size to return to is not half out of the screen
            this.win.setBounds({ x: Math.round(Math.min(Math.max(p.x - d.dx, workArea.x), Math.max(workArea.x, workArea.x + workArea.width - d.width))), y: workArea.y, width: d.width, height: d.height });
            return this.win.maximize();
        }
        this.win.setBounds(boxOf(d.zone, workArea));
        this.snapped = { box: this.win.getBounds(), before: { width: d.width, height: d.height } };
    }
}
