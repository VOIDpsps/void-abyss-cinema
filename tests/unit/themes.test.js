// SPDX-License-Identifier: GPL-3.0-only
const test = require("node:test");
const assert = require("node:assert/strict");
const { OWN_THEMES, customTheme, isOwnTheme, modeOf, paletteOf, themeCss } = require("../../dist/themes/palettes.js");

// OKLCH -> linear sRGB (Björn Ottosson's matrices)
function linear([L, C, h]) {
    const a = C * Math.cos((h * Math.PI) / 180), b = C * Math.sin((h * Math.PI) / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
const enc = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
const dec = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
const rgb = (c) => linear(c).map((x) => enc(Math.min(1, Math.max(0, x))));
const over = (top, alpha, under) => top.map((x, i) => x * alpha + under[i] * (1 - alpha));
const lum = (c) => { const [r, g, b] = c.map(dec); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test("eight hues, each dark and light, with valid ids", () => {
    assert.equal(OWN_THEMES.length, 16);
    assert.equal(new Set(OWN_THEMES).size, 16);
    assert.ok(isOwnTheme("void:pink-light"));
    for (const bad of ["Default", "void:", "void:pink", "void:red-dark", "pink-light", "x.theme.css", null, undefined]) assert.equal(isOwnTheme(bad), false);
});

/** Throws when something of the theme cannot be read or shown. */
function check(id) {
    const p = paletteOf(id);
    for (const [name, c] of Object.entries(p)) {
        if (!Array.isArray(c)) continue;
        assert.ok(linear(c).every((x) => x > -0.004 && x < 1.004), `${name} ${c} is outside sRGB`);
    }
    const grounds = [p.from, p.to, p.modal].flatMap((g) => [rgb(g), over(rgb(p.surface), p.surfaceAlpha, rgb(g))]);
    for (const g of grounds) {
        assert.ok(contrast(rgb(p.text), g) >= 7, `text ${contrast(rgb(p.text), g)}`);
        assert.ok(contrast(rgb(p.textSoft), g) >= 4.5, `soft text ${contrast(rgb(p.textSoft), g)}`);
        for (const k of ["accent", "action", "danger"]) assert.ok(contrast(rgb(p[k]), g) >= 3, `${k} ${contrast(rgb(p[k]), g)}`);
    }
    assert.ok(contrast(rgb(p.onAccent), rgb(p.accent)) >= 4.5, "text on accent");
    assert.ok(contrast(rgb(p.onAction), rgb(p.action)) >= 4.5, "text on the main button");
    assert.ok(contrast(rgb(p.text), rgb(p.warning)) >= 4.5, "text on a warning");
    assert.ok(contrast(rgb(p.onNotice), rgb(p.notice)) >= 4.5, "text on a label");
}

for (const id of OWN_THEMES) {
    test(`${id}: readable everywhere and inside sRGB`, () => {
        check(id);
        assert.match(themeCss(id), new RegExp(`color-scheme:${modeOf(id)}`));
    });
}

test("a color of the person: every hue and strength is as readable as our own themes", () => {
    for (const mode of ["dark", "light"]) for (let hue = 0; hue < 360; hue += 3) for (const strength of [0, 15, 40, 70, 100]) {
        const id = `void:own-${hue}-${strength}-${mode}`;
        assert.ok(isOwnTheme(id));
        assert.equal(modeOf(id), mode);
        try { check(id); } catch (err) { err.message = `${id}: ${err.message}`; throw err; }
    }
});

test("a color of the person: from the picker to the theme", () => {
    assert.match(customTheme("#ff0000", "dark"), /^void:own-29-100-dark$/);
    assert.match(customTheme("#808080", "light"), /^void:own-\d+-0-light$/);
    for (const bad of ["", "red", "#fff", "#12345g", "#ff0000;}"]) assert.equal(customTheme(bad, "dark"), null);
    for (const bad of ["void:own-360-50-dark", "void:own-10-101-light", "void:own-10-dark", "void:own-1-1-dark;x", "void:own--1-5-dark"]) assert.equal(isOwnTheme(bad), false);
});
