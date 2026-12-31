// SPDX-License-Identifier: GPL-3.0-only
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { LastFrame } = require("../../dist/fork/lastFrame.js");

test("the last frame of a paused video is drawn again when the window could not receive it", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    let pause = true, ready = true, asked = 0;
    const mpv = { getRawProperty: () => pause, command: (...args) => { if (args[2] !== "none") asked++; } };
    const frame = new LastFrame(() => mpv, () => ready), pass = () => t.mock.timers.tick(200);

    frame.look(); pass();
    assert.equal(asked, 0, "nothing was left out");
    frame.leftOut(); frame.clear(); pass();
    assert.equal(asked, 0, "another one came");
    pause = false; frame.leftOut(); pass();
    assert.equal(asked, 0, "playing, the next one comes by itself");
    pause = true; ready = false; frame.leftOut(); pass();
    assert.equal(asked, 0, "still busy, or minimized");
    ready = true; frame.look(); frame.look(); pass();
    assert.equal(asked, 1, "once");
    frame.clear(); pass(); frame.look(); pass();
    assert.equal(asked, 1);
    const closed = new LastFrame(() => null, () => true);
    closed.leftOut(); pass();
});
