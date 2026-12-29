// SPDX-License-Identifier: GPL-3.0-only
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const dist = path.resolve(__dirname, "../../dist");
const { SubtitleBox, isVisible, BOX_MARGIN } = require(path.join(dist, "subtitles/box.js"));
const { BUNDLED_FONTS, fontAvailable, fontsDir } = require(path.join(dist, "subtitles/fonts.js"));

const player = (start) => { const p = { ...start }; return { p, get: (n) => { if (!(n in p)) throw new Error("unknown"); return p[n]; }, set: (n, v) => { p[n] = v; } }; };

test("subtitle background: on with a visible color, and off without leaving a trace", () => {
    const mpv = player({ "sub-border-style": "outline-and-shadow", "sub-shadow-offset": 0 });
    const box = new SubtitleBox(mpv);
    box.background("#66000000");
    assert.deepEqual(mpv.p, { "sub-border-style": "background-box", "sub-shadow-offset": BOX_MARGIN });
    box.background("#00000000");
    assert.deepEqual(mpv.p, { "sub-border-style": "outline-and-shadow", "sub-shadow-offset": 0 });
});

test("subtitle background: the person's mpv.conf and old versions are left alone", () => {
    const conf = player({ "sub-border-style": "opaque-box", "sub-shadow-offset": 2 });
    new SubtitleBox(conf).background("#66000000");
    assert.deepEqual(conf.p, { "sub-border-style": "opaque-box", "sub-shadow-offset": 2 });
    const old = player({});
    new SubtitleBox(old).background("#66000000");
    assert.deepEqual(old.p, {});
});

test("subtitle background: colors", () => {
    for (const c of ["#66000000", "#01FFFFFF", "#000000"]) assert.equal(isVisible(c), true, c);
    for (const c of ["#00000000", "#00FFFFFF", "", null, "red"]) assert.equal(isVisible(c), false, String(c));
});

test("fonts: the ones of the app are there, with their licenses, and missing ones are not offered", () => {
    for (const files of Object.values(BUNDLED_FONTS)) for (const f of Object.values(files)) assert.ok(fs.existsSync(path.join(fontsDir(false), f)), f);
    for (const l of ["Roboto-Apache-2.0.txt", "OpenSans-OFL.txt"]) assert.ok(fs.existsSync(path.resolve(dist, "../licenses", l)));
    const installed = new Set(["arial"]);
    assert.deepEqual(["Arial", "Roboto", "open sans", "Helvetica Neue"].map((f) => fontAvailable(f, installed)), [true, true, true, false]);
    assert.equal(fontAvailable("Helvetica Neue", new Set()), true); // not known yet
});
