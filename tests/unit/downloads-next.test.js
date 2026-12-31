// SPDX-License-Identifier: GPL-3.0-only
const assert = require("node:assert/strict");
const Module = require("node:module");
const { test } = require("node:test");
const { mayPass, LOST } = require("../../dist/controllers/downloads/downloadErrors.js");

const load = Module._load;
Module._load = function (name, ...rest) {
    if (name === "electron") return { app: { getPath: () => require("node:os").tmpdir() }, ipcMain: {}, BrowserWindow: {}, Notification: {}, nativeImage: {}, Menu: {}, Tray: {} };
    return load.call(this, name, ...rest);
};
const { find, fromThisPc } = require("../../dist/fork/playDownloaded.js");
const { noticeOf } = require("../../dist/fork/downloadNotice.js");
Module._load = load;

test("only what may pass by itself is waited for", () => {
    for (const err of [new TypeError("terminated"), Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } }), Object.assign(new Error("x"), { code: "ECONNREFUSED" }), new Error("HTTP 503"), new Error("Streaming server error (HTTP 500)"), new Error(LOST), new Error("Stremio streaming server is not running")]) assert.equal(mayPass(err), true, err.message);
    for (const err of [new Error("HTTP 404"), new Error("HTTP 403"), new Error("The source sent an empty file"), Object.assign(new Error("full"), { code: "ENOSPC" }), new Error("Unexpected non-media response (text/html)"), new Error("Download folder not approved: x"), null]) assert.equal(mayPass(err), false, err?.message);
});

test("a downloaded video, and the requests to convert it, go to the file; the rest is not touched", () => {
    const file = "http://127.0.0.1:5000/file/token/film.mkv", film = "https://site.example/film.mkv?a=1&b=2";
    const find = (url) => (url === film ? file : null);
    assert.equal(fromThisPc(film, find), file);
    const convert = (path, media, more = "") => `http://127.0.0.1:11470/hlsv2/${path}?mediaURL=${encodeURIComponent(media)}${more}`;
    assert.equal(fromThisPc(convert("probe", film), find), convert("probe", file));
    const master = new URL(fromThisPc(convert("abc/master.m3u8", film, "&videoCodecs=h264&videoCodecs=vp9"), find));
    assert.equal(master.searchParams.get("mediaURL"), file);
    assert.deepEqual(master.searchParams.getAll("videoCodecs"), ["h264", "vp9"]);
    for (const url of ["https://site.example/other.mkv", convert("probe", "https://site.example/other.mkv"), "http://127.0.0.1:11470/settings", `https://elsewhere.example/hlsv2/probe?mediaURL=${encodeURIComponent(film)}`, "http://127.0.0.1:11470/hlsv2/abc/video0/init.mp4"]) assert.equal(fromThisPc(url, find), null, url);
});

test("with the real list: the video of a torrent, and not the questions about it", () => {
    const Library = require("../../dist/utils/DownloadLibrary.js").default, hash = "a".repeat(40), asked = [];
    const real = Library.getByStreamUrlSync;
    Library.getByStreamUrlSync = (url) => { asked.push(url); return { playUrl: "file" }; };
    const server = `http://127.0.0.1:11470/${hash}/3`;
    for (const url of [server, `${server}?tr=udp%3A%2F%2Fx`, `${server}/`]) assert.equal(find(url), "file", url);
    for (const url of [`${server}/stats.json`, `${server}/stats.json?sys=1`, `${server}/subtitles.vtt`]) assert.equal(find(url), null, url);
    assert.equal(asked.length, 3);
    Library.getByStreamUrlSync = real;
});

test("a notice only for what a person asked for, when it ends", () => {
    const notice = (state, more = {}) => noticeOf({ state, name: "Film\n S01E01", ...more });
    assert.deepEqual(notice("completed"), { title: "Download finished", body: "Film S01E01" });
    assert.deepEqual(notice("failed", { error: "The disk is full" }), { title: "Download failed", body: "Film S01E01: The disk is full" });
    for (const state of ["queued", "preparing", "progressing", "paused", "cancelled"]) assert.equal(notice(state), null);
    assert.equal(notice("completed", { isPreload: true }), null);
});

test("the notice of the transparent window tells what was really saved", async () => {
    const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
    const heard = {}, alerts = [];
    Module._load = function (name, ...rest) {
        if (name === "electron") return { app: {}, ipcMain: { on: (c, f) => { heard[c] = f; }, handle: () => {} }, dialog: {}, BrowserWindow: {}, nativeImage: {}, Menu: {}, Tray: {} };
        return load.call(this, name, ...rest);
    };
    const file = require.resolve("../../dist/controllers/transparencyController.js");
    delete require.cache[file];
    const { setupWindowTransparency } = require(file);
    const Helpers = require("../../dist/utils/Helpers.js").default;
    Module._load = load;
    Helpers.showAlert = async (kind, _title, text) => { alerts.push([kind, text]); return 1; };
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "transparency-")), [set] = [() => heard["set-transparency"]];
    setupWindowTransparency(path.join(dir, "missing", "flag"));
    set()({}, true);
    assert.equal(alerts[0][0], "error");
    assert.match(alerts[0][1], /could not be saved/);
    setupWindowTransparency(path.join(dir, "flag"));
    for (const on of [true, false, false]) { set()({}, on); assert.equal(fs.existsSync(path.join(dir, "flag")), on); }
    assert.deepEqual(alerts.slice(1).map(([kind]) => kind), ["info", "info", "info"]);
});
