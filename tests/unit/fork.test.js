// SPDX-License-Identifier: GPL-3.0-only
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const Module = require("module");
const path = require("path");

const load = Module._load;
Module._load = function (request, ...rest) { return request === "electron" ? { app: { on() {} } } : load.call(this, request, ...rest); };
const { windowTitle } = require("../../dist/fork/windowTitle.js");
const { requirementsOf, defaultThemeItem, DEFAULT_THEME } = require("../../dist/fork/themeGuard.js");
Module._load = load;

test("window title: our name instead of Stremio's, keeping the rest", () => {
    const name = "The Void's Abyss Cinema";
    assert.equal(windowTitle("Stremio - Freedom to Stream"), name);
    assert.equal(windowTitle("Stremio"), name);
    assert.equal(windowTitle(""), name);
    assert.equal(windowTitle("Dune - Stremio"), `Dune - ${name}`);
});

test("Modern Glass asks for the plugin it does not declare; declared ones are kept", () => {
    assert.deepEqual(requirementsOf("liquid-glass.theme.css", undefined), ["horizontal-navigation.plugin.js"]);
    assert.deepEqual(requirementsOf("liquid-glass.theme.css", ["a.plugin.js", "horizontal-navigation.plugin.js"]), ["a.plugin.js", "horizontal-navigation.plugin.js"]);
    assert.deepEqual(requirementsOf("other.theme.css", undefined), []);
});

test("the tray item shows the window and asks the page for the default theme", () => {
    const calls = [];
    const win = { isDestroyed: () => false, webContents: { send: (channel) => calls.push(channel) } };
    defaultThemeItem(() => win, () => calls.push("show")).click();
    assert.deepEqual(calls, ["show", DEFAULT_THEME]);
    assert.doesNotThrow(() => defaultThemeItem(() => null, () => {}).click());
});

test("pinned binaries: every file has a hash, and the notices name the same mpv", () => {
    const { fallback, ...files } = require("../../scripts/pinned-binaries.json");
    for (const [name, { sha256, from }] of Object.entries(files)) {
        assert.match(sha256, /^[0-9a-f]{64}$/, name);
        assert.match(from, /^https:\/\/github\.com\//, name);
    }
    assert.match(fallback, /VOIDpsps\/void-abyss-cinema\/releases\/download\//);
    const commit = /git-([0-9a-f]+)\.7z$/.exec(files["libmpv-2.dll"].from)[1];
    const notices = fs.readFileSync(path.join(__dirname, "../../licenses/THIRD-PARTY.txt"), "utf8");
    assert.ok(notices.includes(`/tree/${commit}`), "licenses/THIRD-PARTY.txt names another mpv");
});

test("no files that only make sense in the original project", () => {
    const root = path.resolve(__dirname, "../..");
    for (const f of ["README.md", "changelog.md", "todo.md", "examples", "flatpak", "build/stremio-enhanced.desktop", ".github/workflows/build.yml", ".github/FUNDING.yml", "scripts/build-flatpak.sh", "scripts/lint-flatpak.sh", "scripts/prepare-flathub-pr.js"]) assert.ok(!fs.existsSync(path.join(root, f)), f);
    assert.deepEqual(fs.readdirSync(path.join(root, "images")).sort(), ["icon.icns", "icon.ico", "icon.png"]);
});

test("settings menus: one address for each page, and what is hidden", () => {
    const { pageHref, mergedAt, movedTo, replacedRows } = require("../../dist/fork/menus.js");
    assert.equal(pageHref("themes"), "#/settings/enhanced/themes");
    assert.equal(pageHref("server"), "#/settings/streaming");
    assert.equal(mergedAt("#/settings/streaming"), "server");
    for (const h of ["#/settings", "#/settings/interface", "#/settings/enhanced/general", "#/"]) assert.equal(mergedAt(h), "", h);
    assert.equal(movedTo("#/settings/enhanced/player"), "#/settings/player");
    assert.equal(movedTo("#/settings/enhanced/themes"), null);
    assert.deepEqual(replacedRows(undefined, "Default", false), ["pause", "quit", "zoom", "external"]);
    assert.deepEqual(replacedRows({ interfaceScale: 125, playerType: "vlc" }, "void:void-dark", true), ["pause", "quit", "theme", "gamepad"]);
});

test("the parts of the app that are compiled are there", () => {
    // npm run setup does not run every install script: a missing one must not reach the installer
    for (const file of ["@kmamal/sdl/dist/sdl.node", "electron-libmpv/build/Release"]) {
        assert.ok(fs.existsSync(path.join(__dirname, "../../node_modules", file)), file);
    }
    assert.ok(fs.readdirSync(path.join(__dirname, "../../node_modules/electron-libmpv/build/Release")).some((f) => f.endsWith(".node")), "electron-libmpv");
});

test("the packages allowed to run install scripts are the ones installed", () => {
    const root = path.resolve(__dirname, "../..");
    const { allowScripts } = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
    const lock = JSON.parse(fs.readFileSync(path.join(root, "package-lock.json"), "utf8")).packages;
    assert.ok(allowScripts[`electron@${lock["node_modules/electron"].version}`], "electron");
    assert.ok(allowScripts[`@kmamal/sdl@${lock["node_modules/@kmamal/sdl"].version}`], "sdl");
    const commit = lock["node_modules/electron-libmpv"].resolved.split("#")[1];
    assert.ok(allowScripts[`github:REVENGE977/electron-libmpv#${commit}`], "electron-libmpv");
});
