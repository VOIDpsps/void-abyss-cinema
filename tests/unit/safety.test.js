// SPDX-License-Identifier: GPL-3.0-only
const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { EventEmitter } = require("node:events");
const fs = require("node:fs");
const Module = require("node:module");
const os = require("node:os");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");
const data = fs.mkdtempSync(path.join(os.tmpdir(), "safety-"));
const asked = [];
let answer = 1;
const electron = { app: { getPath: () => data, on() {} }, ipcMain: { on() {}, handle() {} }, dialog: { showMessageBox: async (...a) => { asked.push(a.at(-1).detail); return { response: answer }; } } };
const load = Module._load;
Module._load = function (request, ...rest) { return request === "electron" ? electron : load.call(this, request, ...rest); };
const { isStremio, keepOnStremio } = require(path.join(root, "dist/fork/navigation.js"));
const { mediaPath, isFolderAllowed, allowFolder, askAboutFolders } = require(path.join(root, "dist/fork/downloadRules.js"));
const { checkDownload } = require(path.join(root, "dist/fork/checkDownload.js"));
Module._load = load;
test.after(() => fs.rmSync(data, { recursive: true, force: true }));

test("window: only Stremio, and links to the web go to the browser", () => {
    for (const url of ["https://web.stremio.com/", "https://web.stremio.com/#/settings"]) assert.equal(isStremio(url), true, url);
    for (const url of ["http://web.stremio.com/", "https://web.stremio.com.example.org/", "https://web.stremio.com@example.org/", "file:///C:/a.html", "data:text/html,a", "", undefined]) assert.equal(isStremio(url), false, String(url));
    const webContents = new EventEmitter();
    const opened = [], loaded = [];
    keepOnStremio({ webContents, loadURL: async (u) => loaded.push(u) }, (u) => opened.push(u));
    const go = (event, url, isMainFrame = true) => { let stopped = false; webContents.emit(event, { url, isMainFrame, preventDefault: () => { stopped = true; } }, url); return stopped; };
    assert.equal(go("will-navigate", "https://web.stremio.com/#/"), false);
    assert.equal(go("will-navigate", "https://example.org/"), true);
    assert.equal(go("will-navigate", "file:///C:/movie.mkv"), true);
    assert.deepEqual(opened, ["https://example.org/"]);
    assert.equal(go("will-redirect", "https://example.org/"), true);
    assert.equal(go("will-redirect", "https://example.org/", false), false); // a trailer inside the page
    go("did-navigate", "https://example.org/");
    assert.deepEqual(loaded, ["https://web.stremio.com/"]);
});

test("downloads: always a video or a subtitle", () => {
    for (const p of ["/d/a.mkv", "/d/a.MP4", "/d/a.srt", "/d/Mr. Robot.ts"]) assert.equal(mediaPath(p), p);
    for (const p of ["/d/a", "/d/a.bat", "/d/a.mkv.exe", "/d/a.lnk", "/d/Mr. Robot - S01E01"]) assert.equal(mediaPath(p), `${p}.mkv`);
});

test("downloads: another folder is asked about once, and the answer is kept", async () => {
    const [no, yes] = [path.join(data, "no"), path.join(data, "yes")];
    await askAboutFolders([no, null, no, 5], null);
    await askAboutFolders([no], null);
    assert.deepEqual(asked, [no]);
    assert.equal(isFolderAllowed(no), false);
    answer = 0;
    await askAboutFolders([yes], null);
    await askAboutFolders([yes], null);
    assert.equal(asked.length, 2);
    assert.equal(isFolderAllowed(yes), true);
    assert.equal(isFolderAllowed(path.join(yes, "inside")), false);
    allowFolder(no);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(data, "download-folders.json"), "utf8")).length, 2);
});

test("installer: runs only if it is the published one", async () => {
    const file = path.join(data, "setup.exe");
    fs.writeFileSync(file, "installer");
    const digest = `sha256:${createHash("sha256").update("installer").digest("hex")}`;
    await checkDownload(file, digest);
    await checkDownload(file, null);
    assert.ok(fs.existsSync(file));
    await assert.rejects(checkDownload(file, `sha256:${"0".repeat(64)}`));
    assert.ok(!fs.existsSync(file));
});

test("every library that goes with the app has its license with it", () => {
    const packages = require(path.join(root, "package-lock.json")).packages;
    const notices = fs.readFileSync(path.join(root, "licenses/THIRD-PARTY.txt"), "utf8");
    for (const [dir, info] of Object.entries(packages)) {
        const full = path.join(root, dir);
        if (!dir.startsWith("node_modules") || info.dev || info.devOptional || info.optional || info.link || !fs.existsSync(full)) continue;
        const name = dir.split("node_modules/").at(-1);
        if (name === "tar") continue; // ours, only used to install, not in the app
        assert.ok(fs.readdirSync(full).some((f) => /^(licen[sc]e|copying)/i.test(f)) || notices.includes(name), `${dir} has no license`);
    }
});
