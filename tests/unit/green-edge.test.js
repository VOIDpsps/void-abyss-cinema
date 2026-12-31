// SPDX-License-Identifier: GPL-3.0-only
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { edgeCrop, GreenEdge } = require("../../dist/fork/greenEdge.js");

test("the last lines are left out only where the card has something empty after them", () => {
    assert.equal(edgeCrop("hevc", "d3d11va", 1920, 804), "1910x800+6+0");
    assert.equal(edgeCrop("hevc", "d3d11va", 3840, 2160), "3832x2156+4+0");
    assert.equal(edgeCrop("av1", "d3d11va", 1920, 1080), "1912x1076+4+0");
    for (const [format, decoder, w, h] of [["h264", "d3d11va", 1920, 1080], ["hevc", "d3d11va-copy", 1920, 804], ["hevc", "nvdec", 1920, 804], ["hevc", "no", 1920, 804], ["hevc", "d3d11va", 1920, 1024], ["hevc", "d3d11va", NaN, NaN], ["", "", 0, 0]]) assert.equal(edgeCrop(format, decoder, w, h), "", `${format} ${decoder} ${w}x${h}`);
    for (const [w, h] of [[1920, 804], [3840, 1600], [1918, 802], [1280, 536], [3840, 2076], [1440, 1080]]) {
        const [cw, ch, x] = edgeCrop("hevc", "d3d11va", w, h).match(/\d+/g).map(Number);
        assert.ok(cw + x <= w && ch < h && [cw, ch, x].every((n) => n % 2 === 0), `inside, and even: ${w}x${h}`);
        assert.ok(Math.abs(cw / ch - w / h) < 0.002, `the same shape: ${w}x${h}`);
    }
});

test("each video has its own, and what is in mpv.conf stays", () => {
    const p = { "video-crop": "", "video-format": "hevc", "hwdec-current": "d3d11va", width: 1920, height: 804 }, set = [];
    const edge = new GreenEdge({ get: (name) => p[name], set: (name, value) => { set.push(value); p[name] = value; } });
    edge.check(); edge.check();
    assert.deepEqual(set, ["1910x800+6+0"], "once");
    edge.reset();
    assert.equal(p["video-crop"], "", "not for the next file, not even while it opens");
    edge.reset();
    assert.equal(set.length, 2);
    edge.check();
    Object.assign(p, { "video-format": "h264", height: 1080 });
    edge.check();
    assert.equal(p["video-crop"], "");
    p["video-crop"] = "100x100+0+0";
    p["video-format"] = "hevc";
    edge.check(); edge.reset();
    assert.equal(p["video-crop"], "100x100+0+0");
});
