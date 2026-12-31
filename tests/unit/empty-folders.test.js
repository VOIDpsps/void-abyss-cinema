// SPDX-License-Identifier: GPL-3.0-only
// What a download that was cancelled or deleted leaves behind: nothing, and nothing else is touched.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const Module = require("node:module");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const dist = path.join(__dirname, "../../dist");

async function until(fn, what) {
    for (let i = 0; i < 250; i++) { if (fn()) return; await new Promise((r) => setTimeout(r, 20)); }
    throw new Error(`Timed out waiting for ${what}`);
}

async function setup(t) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "empty-folders-")), folder = path.join(root, "chosen");
    fs.mkdirSync(folder);
    const asked = {}, load = Module._load;
    const electron = { app: { getPath: (n) => (n === "downloads" ? folder : root) }, ipcMain: { handle: (n, f) => { asked[n] = f; }, on() {} }, BrowserWindow: { getAllWindows: () => [], fromWebContents: () => null }, dialog: {}, shell: {} };
    Module._load = function (name, ...rest) { return name === "electron" ? electron : load.call(this, name, ...rest); };
    const files = Object.keys(require.cache).filter((f) => f.startsWith(dist));
    for (const f of files) delete require.cache[f];
    const { downloadController: downloads } = require(path.join(dist, "controllers/downloadController.js"));
    const { createDownloadRequest } = require(path.join(dist, "utils/StreamDownload.js"));
    const { IPC_CHANNELS } = require(path.join(dist, "constants/index.js"));
    downloads.initIPC();
    // "/slow" sends a part and waits, "/silent" does not even answer, "/whole" ends
    const server = http.createServer((req, res) => {
        if (req.url.startsWith("/silent")) return;
        res.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": 1000 });
        res.write(Buffer.alloc(500, 1));
        if (req.url.startsWith("/whole")) res.end(Buffer.alloc(500, 1));
    });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    t.after(() => { server.closeAllConnections(); server.close(); Module._load = load; fs.rmSync(root, { recursive: true, force: true }); });
    const ask = async (kind, videoId, more = {}) => {
        const request = createDownloadRequest({ url: `http://127.0.0.1:${server.address().port}/${kind}/${encodeURIComponent(videoId)}`, videoId, metaId: "tt1", type: "movie", name: "Movie", ...more }, more.folder ?? null);
        const [answer] = await asked[IPC_CHANNELS.ENQUEUE_DOWNLOADS]({ sender: {} }, [request]);
        assert.ok(answer.success, answer.error);
        return request.id;
    };
    const state = (id) => downloads.getJobById(id)?.state;
    const cancel = async (id) => { downloads.cancelJob(id); await until(() => state(id) === "cancelled", "the cancel"); };
    return { folder, ask, state, cancel, remove: (id) => asked[IPC_CHANNELS.DELETE_DOWNLOADED]({}, id), there: () => fs.readdirSync(folder, { recursive: true }).map((f) => f.replaceAll("\\", "/")).sort() };
}
const episode = (episode) => ({ name: "Show", type: "series", season: 1, episode });

test("cancelling a film takes its folder too, but not the one that was chosen", async (t) => {
    const { ask, cancel, there, folder } = await setup(t);
    const id = await ask("slow", "tt1");
    await until(() => there().some((f) => f.endsWith(".part")), "the file");
    await cancel(id);
    assert.deepEqual(there(), []);
    assert.ok(fs.existsSync(folder));
});

test("also when nothing had arrived yet", async (t) => {
    const { ask, cancel, there } = await setup(t);
    const id = await ask("silent", "tt1");
    await until(() => there().length === 1, "the folder");
    await cancel(id);
    assert.deepEqual(there(), []);
});

test("a folder with something in it stays", async (t) => {
    const { ask, cancel, there, folder } = await setup(t);
    const id = await ask("slow", "tt1");
    await until(() => there().some((f) => f.endsWith(".part")), "the file");
    fs.writeFileSync(path.join(folder, "Movie", "notes.txt"), "mine");
    await cancel(id);
    assert.deepEqual(there(), ["Movie", "Movie/notes.txt"]);
});

test("the folder that another download has just made stays, and goes with the last one", async (t) => {
    const { ask, cancel, there } = await setup(t);
    const first = await ask("slow", "tt1:1:1", episode(1));
    await until(() => there().some((f) => f.endsWith(".part")), "the file");
    const second = await ask("silent", "tt1:1:2", episode(2)); // has no file yet
    await new Promise((r) => setTimeout(r, 200));
    await cancel(first);
    assert.deepEqual(there(), ["Show", "Show/Season 1"]);
    await cancel(second);
    assert.deepEqual(there(), []);
});

test("deleting a finished download: the season and the series go when they are empty", async (t) => {
    const { ask, state, remove, there } = await setup(t);
    for (const n of [1, 2]) { const id = await ask("whole", `tt1:1:${n}`, episode(n)); await until(() => state(id) === "completed", "the end"); }
    assert.equal(there().length, 4);
    assert.equal(remove("tt1:1:1"), true);
    assert.deepEqual(there(), ["Show", "Show/Season 1", "Show/Season 1/Show - S01E02.mp4"]);
    assert.equal(remove("tt1:1:2"), true);
    assert.deepEqual(there(), []);
});

test("a file that was moved, and a folder that is a link, are left alone", async (t) => {
    const { removeEmptyFolders, rootOf } = require(path.join(dist, "fork/emptyFolders.js"));
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "empty-link-"));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    assert.equal(rootOf(path.join(root, "Films", "Movie.mp4"), ["Movie"]), null);
    assert.equal(rootOf(path.join(root, "Show", "Season 1", "a.mp4"), ["Show", "Season 1"]), root);
    fs.mkdirSync(path.join(root, "elsewhere"));
    fs.symlinkSync(path.join(root, "elsewhere"), path.join(root, "Movie"), "junction");
    removeEmptyFolders(path.join(root, "Movie", "Movie.mp4"), root, () => false, []);
    assert.ok(fs.lstatSync(path.join(root, "Movie")).isSymbolicLink());
    fs.mkdirSync(path.join(root, "outside"));
    removeEmptyFolders(path.join(root, "outside", "x.mp4"), path.join(root, "elsewhere"), () => false, []);
    assert.ok(fs.existsSync(path.join(root, "outside")), "not inside of the chosen folder");
});
