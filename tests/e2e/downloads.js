// SPDX-License-Identifier: GPL-3.0-only
// Downloads when things go wrong, with the real download code, disk and network (a server on this PC):
//
//   npm run dist && npm run test:e2e:downloads
const fs = require("node:fs"), path = require("node:path"), os = require("node:os");

if (!process.versions.electron) {
    const result = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "downloads-result-")), "result");
    const env = { ...process.env, DOWNLOADS_RESULT: result };
    delete env.ELECTRON_RUN_AS_NODE;
    require("node:child_process").spawnSync(require("electron"), [__filename, ...(process.platform === "linux" ? ["--no-sandbox"] : [])], { stdio: "inherit", env, timeout: 90_000 });
    process.exit(fs.existsSync(result) ? 0 : 1);
}

const assert = require("node:assert/strict"), http = require("node:http"), crypto = require("node:crypto");
const { app, ipcMain } = require("electron");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "downloads-e2e-"));
for (const name of ["user", "videos"]) fs.mkdirSync(path.join(dir, name));
app.setPath("userData", path.join(dir, "user"));
app.setPath("downloads", path.join(dir, "videos"));

const SIZE = 4 * 1024 * 1024, first = crypto.randomBytes(SIZE), second = crypto.randomBytes(SIZE), longer = crypto.randomBytes(SIZE + 1000);
/** How the server behaves for each video, by name. */
const rules = {}, asked = [];
const server = http.createServer((req, res) => {
    const name = req.url.slice(1).split(".")[0], rule = rules[name];
    rule.times = (rule.times ?? 0) + 1;
    const changed = rule.changes && rule.times > 1, data = changed ? (rule.noEtag ? longer : second) : first, total = data.length, etag = changed ? '"second"' : '"first"';
    asked.push({ name, range: req.headers.range });
    if (rule.failsFirst && rule.times === 1) { res.writeHead(503); return res.end(); }
    if (rule.status) { res.writeHead(rule.status); return res.end(); }
    const from = Number(/bytes=(\d+)-/.exec(req.headers.range ?? "")?.[1] ?? 0);
    if (rule.empty) { res.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": 0 }); return res.end(); }
    const partly = from > 0 && !rule.noRange && (!req.headers["if-range"] || req.headers["if-range"] === etag);
    const start = partly ? from : 0;
    res.writeHead(partly ? 206 : 200, { "Content-Type": rule.type ?? "video/mp4", ...(rule.short && partly ? {} : { "Content-Length": total - start }), ...(rule.noEtag ? {} : { ETag: etag }), ...(partly ? { "Content-Range": `bytes ${start}-${total - 1}/${total}` } : {}) });
    if (rule.drops && rule.times === 1) return res.write(data.subarray(0, SIZE / 2), () => setTimeout(() => res.destroy(), 150));
    if (rule.short && partly && rule.times === 2) return res.end(data.subarray(start, start + 1000));
    if (!rule.slow) return res.end(data.subarray(start));
    let at = start;
    const timer = setInterval(() => { if (at >= SIZE) { clearInterval(timer); return res.end(); } res.write(data.subarray(at, at += 131072)); }, 30);
    res.on("close", () => clearInterval(timer));
});

app.whenReady().then(async () => {
    const handlers = {}, handle = ipcMain.handle.bind(ipcMain);
    ipcMain.handle = (channel, fn) => { handlers[channel] = fn; handle(channel, fn); };
    await new Promise((done) => server.listen(0, "127.0.0.1", done));
    const dist = path.join(__dirname, "..", "..", "dist");
    const { downloadController } = require(path.join(dist, "controllers", "downloadController"));
    const { trayController } = require(path.join(dist, "controllers", "trayController"));
    const { IPC_CHANNELS } = require(path.join(dist, "constants"));
    // Left from the last time the app was open: the server in the middle answers with an error at first, or is not up yet
    const later = http.createServer((req, res) => res.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": SIZE }).end(first));
    await new Promise((done) => later.listen(0, "127.0.0.1", done));
    const laterPort = later.address().port;
    await new Promise((done) => later.close(done));
    rules.proxied = { failsFirst: true };
    fs.writeFileSync(path.join(dir, "user", "downloads-queue.json"), JSON.stringify([["proxied", server.address().port], ["notup", laterPort]].map(([id, port]) => ({
        id, name: id, source: { url: `http://127.0.0.1:${port}/${id}.mp4` }, relativePath: `${id}/${id}`, folder: null, keepExisting: true, url: null, target: null,
    }))));
    const last = {}, seen = {};
    downloadController.onJobUpdate((p) => { last[p.id] = p; (seen[p.id] ??= []).push(p); });
    downloadController.initIPC();
    const call = (channel, ...args) => handlers[IPC_CHANNELS[channel]]({ sender: null }, ...args);
    const until = async (id, ...states) => {
        for (const end = Date.now() + 25_000; !states.includes(last[id]?.state);) {
            if (Date.now() > end) throw new Error(`${id}: ${last[id]?.state} ${last[id]?.error ?? ""} instead of ${states}`);
            await new Promise((r) => setTimeout(r, 25));
        }
    };
    const start = async (name, rule, extra = {}) => {
        rules[name] = rule;
        const [answer] = await call("ENQUEUE_DOWNLOADS", [{ id: name, name, source: { url: `http://127.0.0.1:${server.address().port}/${name}.mp4` }, relativePath: `${name}/${name}`, folder: null, keepExisting: true, meta: { videoId: name, metaId: name, type: "movie", name }, ...extra }]);
        assert.equal(answer.success, true, answer.error);
    };
    const files = (name) => { try { return fs.readdirSync(path.join(dir, "videos", name)); } catch { return []; } };
    const saved = (name, data) => {
        assert.deepEqual(files(name), [`${name}.mp4`]);
        assert.ok(fs.readFileSync(path.join(dir, "videos", name, `${name}.mp4`)).equals(data), `${name} is not the file of the server`);
    };
    const step = async (what, fn) => { await fn(); console.log(`[downloads] PASS ${what}`); };

    await step("a connection that drops is a failure, and trying again goes on from there", async () => {
        await start("drops", { drops: true });
        await until("drops", "failed");
        assert.deepEqual(files("drops"), ["drops.mp4.part"]);
        await call("RETRY_DOWNLOAD", "drops");
        await until("drops", "completed");
        assert.equal(asked.filter((a) => a.name === "drops").at(-1).range, `bytes=${SIZE / 2}-`);
        saved("drops", first);
    });
    await step("a file that changed on the server starts again, instead of being glued to the old one", async () => {
        await start("changes", { drops: true, changes: true });
        await until("changes", "failed");
        await call("RETRY_DOWNLOAD", "changes");
        await until("changes", "completed");
        saved("changes", second);
        await start("resized", { drops: true, changes: true, noEtag: true });
        await until("resized", "failed");
        await call("RETRY_DOWNLOAD", "resized");
        await until("resized", "completed");
        saved("resized", longer);
    });
    await step("a server that cannot continue a file sends it all again", async () => {
        await start("whole", { drops: true, noRange: true });
        await until("whole", "failed");
        await call("RETRY_DOWNLOAD", "whole");
        await until("whole", "completed");
        saved("whole", first);
        assert.ok(seen.whole.some((p) => p.state === "progressing" && p.restarted), "nobody is told that it started again");
        assert.ok(!seen.drops.some((p) => p.restarted));
    });
    await step("a file that is not whole is never called finished", async () => {
        await start("short", { drops: true, short: true });
        await until("short", "failed");
        assert.match(last.short.error, /connection was lost/);
        await call("RETRY_DOWNLOAD", "short");
        await until("short", "queued", "preparing", "progressing");
        await until("short", "failed");
        assert.match(last.short.error, /connection was lost/);
        await call("RETRY_DOWNLOAD", "short");
        await until("short", "completed");
        saved("short", first);
        await start("empty", { empty: true });
        await until("empty", "failed");
        assert.match(last.empty.error, /empty/);
    });
    await step("a page or an error is never saved as a video", async () => {
        await start("page", { type: "text/html" });
        await start("gone", { status: 404 });
        for (const name of ["page", "gone"]) { await until(name, "failed"); assert.deepEqual(files(name), []); }
    });
    await step("pausing and going on, also many times in a row; canceling leaves nothing", async () => {
        await start("pause", { slow: true });
        await until("pause", "progressing");
        for (let i = 0; i < 5; i++) { await call("PAUSE_DOWNLOAD", "pause"); await call("RESUME_DOWNLOAD", "pause"); }
        await call("PAUSE_DOWNLOAD", "pause");
        await until("pause", "paused");
        await call("RESUME_DOWNLOAD", "pause");
        await until("pause", "completed");
        saved("pause", first);
        await start("cancel", { slow: true });
        await until("cancel", "progressing");
        await call("CANCEL_DOWNLOAD", "cancel");
        await until("cancel", "cancelled");
        assert.deepEqual(files("cancel"), []);
    });
    await step("a request has only the fields that a request may have", async () => {
        await start("fields", {}, { isPreload: true, preloadMode: "preload", skipLibraryAdd: true, parts: {} });
        await until("fields", "completed");
        assert.equal(last.fields.isPreload, false);
        assert.equal(last.fields.parts, undefined);
        assert.ok((await call("GET_ALL_DOWNLOADED")).some((f) => f.videoId === "fields"));
    });
    await step("a damaged list is kept aside, not replaced by an empty one", async () => {
        const { readJson, writeJson } = require(path.join(dist, "utils", "JsonFile"));
        const list = path.join(dir, "user", "list.json");
        writeJson(list, [1, 2]);
        assert.deepEqual(readJson(list), [1, 2]);
        fs.writeFileSync(list, "[1, 2");
        assert.throws(() => readJson(list));
        assert.equal(fs.readFileSync(`${list}.bak`, "utf-8"), "[1, 2");
    });
    await step("asking for an episode that is being prepared makes it a download, with what it has so far", async () => {
        const url = `http://127.0.0.1:${server.address().port}/next.mp4`, meta = { videoId: "tt1:1:2", metaId: "tt1", type: "series", name: "Next" };
        rules.next = { slow: true };
        downloadController.enqueueRequests([{ id: "preload:tt1:1:2", name: "Next", source: { url }, relativePath: "next/next", folder: null, keepExisting: true, meta, isPreload: true, preloadMode: "keep" }]);
        await until("preload:tt1:1:2", "progressing");
        downloadController.pausePreloadDownloads(); // the video needs the connection
        await until("preload:tt1:1:2", "paused");
        const [answer] = await call("ENQUEUE_DOWNLOADS", [{ id: "asked", name: "Next", source: { url }, relativePath: "other/other", folder: null, keepExisting: true, meta }]);
        assert.deepEqual(answer, { id: "asked", success: true });
        assert.equal(last["preload:tt1:1:2"].state, "cancelled"); // whoever followed the preparation lets go of it
        assert.equal(downloadController.getJobById("preload:tt1:1:2"), null);
        downloadController.cancelPreloadJobs(); // leaving the player
        assert.equal(downloadController.getActivePreloadJobs().length, 0);
        await until("asked", "progressing");
        // Preparing it again, by itself, does not touch the one that was asked for
        assert.equal(downloadController.enqueueRequests([{ id: "preload:tt1:1:2", name: "Next", source: { url }, relativePath: "next/next", folder: null, meta, isPreload: true, preloadMode: "keep" }])[0].success, false);
        await until("asked", "completed");
        saved("next", first);
        assert.equal(asked.filter((a) => a.name === "next").length, 2, "it did not go on from the same part");
        assert.equal((await call("GET_ALL_DOWNLOADED")).filter((f) => f.videoId === "tt1:1:2").length, 1);
        // One that is just being canceled is not taken over: the new one is a download of its own
        const last2 = { videoId: "tt1:1:3", metaId: "tt1", type: "series", name: "Third" }, url2 = url.replace("next", "third");
        rules.third = { slow: true };
        downloadController.resumePreloadDownloads();
        downloadController.enqueueRequests([{ id: "preload:tt1:1:3", name: "Third", source: { url: url2 }, relativePath: "third/third", folder: null, keepExisting: true, meta: last2, isPreload: true, preloadMode: "keep" }]);
        await until("preload:tt1:1:3", "progressing");
        downloadController.cancelJob("preload:tt1:1:3");
        await call("ENQUEUE_DOWNLOADS", [{ id: "third", name: "Third", source: { url: url2 }, relativePath: "third/third", folder: null, keepExisting: true, meta: last2 }]);
        await until("third", "completed");
        assert.equal(files("third").length, 1);
        downloadController.resumePreloadDownloads();
    });
    await step("what was left from the last time waits for the connection; what is new fails at once", async () => {
        for (const id of ["proxied", "notup"]) assert.ok(seen[id].some((p) => p.state === "queued" && p.waiting), `${id} did not wait`);
        await new Promise((done) => later.listen(laterPort, "127.0.0.1", done));
        for (const id of ["proxied", "notup"]) { await until(id, "completed", "failed"); saved(id, first); }
        await start("busy", { status: 503 });
        await until("busy", "failed");
        later.close();
    });
    // Last: it says that the app is quitting
    await step("closing the app with a download going is not a failure: it waits for the next start", async () => {
        await start("quit", { slow: true });
        await until("quit", "progressing");
        trayController.markQuitting();
        server.closeAllConnections();
        await until("quit", "queued", "failed");
        const [job] = JSON.parse(fs.readFileSync(path.join(dir, "user", "downloads-queue.json"), "utf-8")).filter((j) => j.id === "quit");
        assert.ok(job && !job.failed, "it is kept, and not as failed");
        assert.deepEqual(files("quit"), ["quit.mp4.part"]);
    });
    console.log("[downloads] RESULT: PASS");
    fs.writeFileSync(process.env.DOWNLOADS_RESULT, "ok");
}).catch((err) => console.error("[downloads] FAIL", err)).finally(() => app.exit(0));
