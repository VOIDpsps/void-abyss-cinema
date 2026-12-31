// SPDX-License-Identifier: GPL-3.0-only
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { bringPictureBack } = require("../../dist/fork/pictureAfterFallback.js");

/** mpv, with a drawing that takes a while to change and a picture that is turned off meanwhile. */
function player({ ready = 200, off = 100 } = {}) {
    const start = Date.now(), set = [];
    let vid = "1";
    return { set, getBackendInfo: () => ({ sharedTexture: Date.now() - start < ready }), getRawProperty: () => (set.length ? vid : Date.now() - start < off ? "1" : "no"), property: (name, value) => { set.push([name, value, Date.now() - start]); vid = value; } };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("the picture comes back once, with the same track, when the new drawing is ready", async () => {
    const mpv = player();
    bringPictureBack(() => mpv, "2");
    await sleep(500);
    assert.equal(mpv.set.length, 1);
    assert.deepEqual(mpv.set[0].slice(0, 2), ["vid", "2"]);
    assert.ok(mpv.set[0][2] >= 199, "before the new drawing was ready");
});

test("nothing is touched when there was no picture, when it stayed, or when another video was opened", async () => {
    for (const before of ["no", "auto", null, undefined, false]) { const mpv = player(); bringPictureBack(() => mpv, before); await sleep(20); assert.equal(mpv.set.length, 0); }
    const stayed = player({ off: 1e9 }), changed = player();
    let same = true;
    bringPictureBack(() => stayed, "1");
    bringPictureBack(() => (same ? changed : null), "1");
    same = false;
    await sleep(400);
    assert.equal(stayed.set.length, 0);
    assert.equal(changed.set.length, 0);
});
