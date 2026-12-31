// SPDX-License-Identifier: GPL-3.0-only
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { boxOf, looseUnder, WindowDrag, zoneAt } = require(path.resolve(__dirname, "../../dist/fork/windowSnap.js"));

// Two screens side by side, with the taskbar at the bottom of each
const ONE = { bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 0, width: 1920, height: 1032 } };
const TWO = { bounds: { x: 1920, y: 0, width: 2561, height: 1440 }, workArea: { x: 1920, y: 0, width: 2561, height: 1392 } };

test("the zones of a screen", () => {
    const at = (x, y, s = ONE) => zoneAt({ x, y }, s.bounds);
    assert.equal(at(900, 0), "max");
    assert.equal(at(900, 30), null);
    assert.equal(at(900, 1079), null);
    assert.equal(at(0, 500), "left");
    assert.equal(at(1919, 500), "right");
    assert.deepEqual([at(0, 0), at(1919, 5), at(0, 1079), at(1919, 1000)], ["top-left", "top-right", "bottom-left", "bottom-right"]);
    assert.equal(at(1920, 700, TWO), "left");
    assert.equal(at(4480, 700, TWO), "right");
});

test("the boxes cover the screen without the taskbar, with no gap", () => {
    for (const { workArea } of [ONE, TWO]) {
        const [l, r, tl, tr, bl, br] = ["left", "right", "top-left", "top-right", "bottom-left", "bottom-right"].map((z) => boxOf(z, workArea));
        assert.equal(l.width + r.width, workArea.width);
        assert.equal(r.x, l.x + l.width);
        assert.equal(l.height, workArea.height);
        assert.equal(tl.height + bl.height, workArea.height);
        assert.equal(tl.width * tl.height + tr.width * tr.height + bl.width * bl.height + br.width * br.height, workArea.width * workArea.height);
        assert.deepEqual(boxOf("max", workArea), workArea);
    }
});

function desk(bounds = { x: 200, y: 200, width: 1000, height: 600 }) {
    let p = { x: 0, y: 0 }, box = { ...bounds }, normal = { ...bounds }, max = false;
    const shown = [];
    const displayOf = (q) => (q.x >= 1920 ? TWO : ONE);
    const win = {
        getBounds: () => ({ ...box }), getNormalBounds: () => ({ ...normal }), isMaximized: () => max,
        setBounds: (b) => { box = { ...b }; if (!max) normal = { ...b }; },
        maximize: () => { normal = { ...box }; max = true; box = { ...displayOf(p).workArea }; },
        unmaximize: () => { max = false; box = { ...normal }; },
    };
    const screen = { pointer: () => p, display: displayOf, preview: (b) => shown.push(b) };
    let snaps = true;
    const it = new WindowDrag(win, screen, () => snaps);
    const drag = (from, ...to) => { p = from; it.start(); for (p of to) it.move(); };
    return { win, it, shown, drag, off: () => { snaps = false; } };
}

test("moving, and a click that moves nothing", () => {
    const d = desk();
    d.drag({ x: 300, y: 210 }, { x: 302, y: 211 });
    assert.deepEqual(d.win.getBounds(), { x: 200, y: 200, width: 1000, height: 600 });
    d.it.end(true);
    d.drag({ x: 300, y: 210 }, { x: 400, y: 310 });
    d.it.end(true);
    assert.deepEqual(d.win.getBounds(), { x: 300, y: 300, width: 1000, height: 600 });
    assert.deepEqual(d.shown.filter(Boolean), []);
});

test("half of the screen, and back to its size when dragged away", () => {
    const d = desk();
    d.drag({ x: 300, y: 210 }, { x: 100, y: 400 }, { x: 0, y: 500 });
    assert.deepEqual(d.shown, [{ x: 0, y: 0, width: 960, height: 1032 }]);
    d.it.end(true);
    assert.equal(d.shown.at(-1), null);
    assert.deepEqual(d.win.getBounds(), { x: 0, y: 0, width: 960, height: 1032 });
    d.drag({ x: 480, y: 15 }, { x: 700, y: 300 });
    d.it.end(true);
    assert.deepEqual(d.win.getBounds(), { x: 200, y: 285, width: 1000, height: 600 });
});

test("the top maximizes, and a maximized window comes loose under the pointer", () => {
    const d = desk();
    d.drag({ x: 700, y: 210 }, { x: 900, y: 0 });
    d.it.end(true);
    assert.ok(d.win.isMaximized());
    assert.deepEqual([d.win.getNormalBounds().width, d.win.getNormalBounds().y], [1000, 0]);
    d.drag({ x: 960, y: 20 }, { x: 962, y: 21 });
    assert.ok(d.win.isMaximized(), "a click does not restore it");
    d.it.end(true);
    d.drag({ x: 960, y: 20 }, { x: 960, y: 200 });
    assert.ok(!d.win.isMaximized());
    d.it.end(true);
    assert.deepEqual(d.win.getBounds(), { x: 460, y: 180, width: 1000, height: 600 });
});

test("another screen, an interrupted drag, and when snapping is off", () => {
    const d = desk();
    d.drag({ x: 300, y: 210 }, { x: 2500, y: 300 }, { x: 4480, y: 700 });
    d.it.end(true);
    assert.deepEqual(d.win.getBounds(), boxOf("right", TWO.workArea));
    d.drag({ x: 4000, y: 10 }, { x: 900, y: 300 }, { x: 0, y: 500 });
    d.it.end(false);
    assert.equal(d.win.getBounds().width, 1000, "not snapped");
    assert.equal(d.shown.at(-1), null);
    const pip = desk();
    pip.off();
    pip.drag({ x: 300, y: 210 }, { x: 0, y: 500 });
    pip.it.end(true);
    assert.equal(pip.win.getBounds().width, 1000);
    assert.deepEqual(looseUnder({ x: 1919, y: 10 }, ONE.workArea, { width: 1000, height: 600 }).y, 0);
});

test("a size left from a larger screen fits this one when the window comes loose", () => {
    const d = desk({ x: 0, y: 0, width: 3493, height: 1361 });
    d.win.maximize();
    d.drag({ x: 960, y: 20 }, { x: 960, y: 200 });
    d.it.end(true);
    assert.deepEqual([d.win.getBounds().width, d.win.getBounds().height], [ONE.workArea.width, ONE.workArea.height]);
});
