// SPDX-License-Identifier: GPL-3.0-only
// With the HTML5 player: "Play" in Settings > Downloads shows the file of this PC, without asking the network. And the
// notice of the system, which only comes with the window in the tray.
//
//   npm run dist && STREMIO_WEB_BUILD=... npm run test:e2e:html5-download
const assert = require("node:assert/strict"), fs = require("node:fs"), http = require("node:http"), path = require("node:path");
const { onStremioWeb } = require("./stremio-web.js");
const root = path.resolve(__dirname, "../.."), film = fs.readFileSync(path.join(root, "assets/self-test/vp9-1080p60.webm"));

onStremioWeb(__filename, "html5-download", async ({ win, js, go, step, until, sleep, startWith, installAddon, board }) => {
    const { Notification } = require("electron"), told = [];
    // GitHub's Linux has nothing that shows them
    Notification.isSupported = () => true;
    Notification.prototype.show = function () { told.push(this); };
    const asked = [];
    const site = http.createServer((req, res) => {
        asked.push(`${req.method} ${req.url} ${req.headers.range ?? ""}`);
        const start = Number(/bytes=(\d+)-/.exec(req.headers.range ?? "")?.[1] ?? 0);
        res.writeHead(req.headers.range ? 206 : 200, { "Content-Type": "video/webm", "Accept-Ranges": "bytes", "Access-Control-Allow-Origin": "*", "Content-Length": film.length - start, ...(req.headers.range ? { "Content-Range": `bytes ${start}-${film.length - 1}/${film.length}` } : {}) });
        res.end(req.method === "HEAD" ? undefined : film.subarray(start));
    });
    await new Promise((done) => site.listen(0, "127.0.0.1", done));
    const address = `http://127.0.0.1:${site.address().port}/film.webm`;
    await startWith({});
    await board();
    await installAddon(address);
    const video = (code) => js(`(() => { const v = document.querySelector('[class*="player-container"] video') ?? document.querySelector("video"); return v ? (${code}) : null; })()`);
    const api = (code) => js(`window.StremioEnhancedAPI.${code}`);
    let link = null;

    await step("before it is downloaded, the video comes from the network", async () => {
        await go("#/detail/movie/tt100000010/tt100000010");
        link = await until(() => js(`document.querySelector('a[href*="#/player/"]')?.getAttribute("href")`), "the source", 40_000);
        await go(link);
        await until(() => video("v.currentTime > 0.3"), "playing", 40_000);
        assert.ok(asked.some((a) => a.startsWith("GET")));
    });
    await step("a download with the window in the tray ends with one notice, and only then", async () => {
        await go("#/");
        await sleep(1000);
        const request = (id) => api(`enqueueDownloads([${JSON.stringify({ id, name: "Abyssal", source: { url: address }, relativePath: `${id}/${id}`, folder: null, keepExisting: true, meta: { videoId: "tt100000010", metaId: "tt100000010", type: "movie", name: "Abyssal", playerLink: null } })}])`);
        const finished = (n) => until(async () => (await api("getAllDownloaded()")).length === n, `${n} downloads`);
        await request("seen");
        await finished(1);
        assert.equal(told.length, 0, "a notice with the window open");
        const [first] = await api("getAllDownloaded()");
        await api(`deleteDownloaded(${JSON.stringify(first.videoId)}, ${JSON.stringify(first.token)})`);
        win.hide();
        await request("tray");
        await finished(1);
        await until(() => told.length === 1, "the notice");
        assert.match(told[0].title, /Download (finished|concluído)/);
        assert.equal(told[0].body, "Abyssal");
        told[0].emit("click");
        await until(() => win.isVisible(), "the window");
        await until(() => js(`location.hash === "#/settings/enhanced/downloads"`), "the page of the downloads");
    });
    await step("downloaded, the same source plays from this PC", async () => {
        asked.length = 0;
        await go(link);
        await until(() => video("v.currentTime > 0.3"), "playing", 40_000);
        assert.deepEqual(asked, [], "it asked the network");
    });
    site.close();
});
