// SPDX-License-Identifier: GPL-3.0-only
// Offline end-to-end test of the Discord card: the real app, with a simulated Stremio page,
// Stremio account and Discord. No network, no login. On a PC, close Discord first.
//
//   npm run dist && npm run test:e2e:card            (HTML5 player)
//   npm run dist && npm run test:e2e:card -- --mpv   (embedded mpv, its events simulated)
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");

const root = path.resolve(__dirname, "../..");

if (!process.versions.electron) {
    const env = { ...process.env };
    delete env.ELECTRON_RUN_AS_NODE;
    const args = [__filename, "--no-stremio-server", "--test-bridge", ...process.argv.slice(2)];
    if (process.platform === "linux") args.push("--no-sandbox");
    // The app quits as usual at the end (exit code 0), so the result of the test goes through a file
    env.CARD_TEST_RESULT = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "card-result-")), "result");
    const { status, signal } = require("node:child_process").spawnSync(require("electron"), args, { stdio: "inherit", env, timeout: 240_000 });
    const passed = fs.existsSync(env.CARD_TEST_RESULT) && fs.readFileSync(env.CARD_TEST_RESULT, "utf8") === "passed";
    if (passed && status !== 0) console.error(`[card] FAIL The app did not quit cleanly (${signal ?? status}).`);
    if (passed && status === 0) console.log("[card] PASS the app quits cleanly");
    process.exit(passed && status === 0 ? 0 : 1);
}

const { app, ipcMain, session, BrowserWindow } = require("electron");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "card-e2e-"));
const userData = path.join(dir, "user");
fs.mkdirSync(userData);
process.env.APPDATA = process.env.XDG_CONFIG_HOME = dir;
if (process.platform !== "win32") process.env.XDG_RUNTIME_DIR = dir;
app.commandLine.appendSwitch("user-data-dir", userData);
app.setPath("userData", userData);
const useMpv = process.argv.includes("--mpv");
// The app looks for libmpv next to its entry point, which here is this file
if (process.platform === "win32") process.env.ELECTRON_LIBMPV_PATH ??= path.join(root, "resources", "libmpv", `win-${process.arch}`, "libmpv-2.dll");
if (!useMpv) fs.writeFileSync(path.join(userData, "player-settings.json"), JSON.stringify({ videoPlayer: "html5" }));

const KEY = "SECRETSESSIONKEY123==";
const output = [];
for (const stream of [process.stdout, process.stderr]) {
    const write = stream.write.bind(stream);
    stream.write = (chunk, ...rest) => { output.push(String(chunk)); return write(chunk, ...rest); };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, label, ms = 15_000) {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) {
        const v = await fn();
        if (v) return v;
    }
    throw new Error(`Timed out waiting for ${label}. Last cards:\n${JSON.stringify(cards.slice(-3), null, 1)}`);
}
const step = async (name, fn) => { await fn(); console.log(`[card] PASS ${name}`); };

// --- Discord ------------------------------------------------------------------------------------
const { FrameReader } = require(path.join(root, "dist/discord-card/discord.js"));
const cards = [];
const pipe = process.platform === "win32" ? "\\\\?\\pipe\\discord-ipc-0" : path.join(dir, "discord-ipc-0");
const frame = (op, o) => { const b = Buffer.from(JSON.stringify(o)); const h = Buffer.alloc(8); h.writeUInt32LE(op, 0); h.writeUInt32LE(b.length, 4); return Buffer.concat([h, b]); };
let sockets = new Set();
const discord = net.createServer((s) => {
    sockets.add(s);
    s.on("error", () => {});
    s.on("close", () => sockets.delete(s));
    const reader = new FrameReader();
    s.on("data", (chunk) => {
        for (const { op, body } of reader.push(chunk)) {
            if (op === 0) s.write(frame(1, { cmd: "DISPATCH", evt: "READY", data: { user: { username: "test" } } }));
            else if (op === 1) { cards.push({ at: Date.now(), ...(body.args.activity ?? { cleared: true }) }); s.write(frame(1, { cmd: body.cmd, evt: null, data: {}, nonce: body.nonce })); }
        }
    });
});

// --- Stremio page and account ----------------------------------------------------------------------
const library = new Map();
const push = (id, video, lag, offset) => {
    const at = Date.now();
    library.set(id, { at, item: { _id: id, name: "On the phone", type: "movie", poster: "", _mtime: new Date(at).toISOString(),
        state: { lastWatched: new Date(at - lag).toISOString(), timeOffset: offset, duration: 7_200_000, video_id: video } } });
};
const accountCalls = [];
const lookups = [];
const videoFile = path.join(dir, "v.webm");
const page = `<!doctype html><meta charset="utf-8"><title>Stremio</title>
<style>body{background:#0c0b11;color:#fff;font:15px sans-serif;margin:0;--primary-foreground-color:#fff;--primary-accent-color:#7b5bf5;--overlay-color:rgba(255,255,255,.06)}
.settings-content-x{display:flex}.pane-x{flex:1;padding:20px}nav{width:220px;padding:20px}</style>
<div id="app"><div id="view"></div></div><script>
localStorage.setItem("autokillService", "false"); // leave this PC's Stremio Service alone
localStorage.setItem("profile", localStorage.getItem("profile") ?? JSON.stringify({ auth: { key: ${JSON.stringify(KEY)} }, settings: {} }));
const videos = [1,2,3,4].map((n) => ({ id: "tt0903747:2:" + n, season: 2, episode: n, title: "Episode name " + n }));
window.core = { dispatch() {}, async getState(model) {
  const p = location.hash.slice(2).split("/").map(decodeURIComponent);
  if (model === "meta_details") return { metaItem: { type: "Ready", content: { type: "Ready", content: { id: p[2], type: p[1], name: "Breaking Bad", poster: "https://images.example/p.png" } } } };
  if (p[0] !== "player") return null;
  return { selected: { metaRequest: { path: { type: p[4], id: p[5] } }, streamRequest: { path: { type: p[4], id: p[6] } } },
    metaItem: { type: "Ready", content: { id: p[5], type: p[4], name: "Breaking Bad", poster: "https://images.example/p.png", releaseInfo: "2008", runtime: "47 min", videos } },
    seriesInfo: { season: 2, episode: Number(p[6].split(":")[2]) }, libraryItem: { state: { timeOffset: 0, duration: 0 } } };
} };
function show() {
  const v = document.getElementById("view");
  if (location.hash.startsWith("#/player") && ${!useMpv}) v.innerHTML = '<video muted src="https://web.stremio.com/v.webm"></video>', v.firstChild.play();
  else if (location.hash.startsWith("#/settings")) v.innerHTML = '<div class="settings-content-x"><nav><div class="group-x"><div class="label-x">Stremio</div><a class="item-x"><svg class="icon-x"></svg><div>General</div></a></div></nav><div class="pane-x"><div class="page-container-x"><div class="page-x"><section class="group-x"></section></div></div></div></div>';
  else v.innerHTML = "";
}
addEventListener("hashchange", show); show();
</script>`;

async function answer(request) {
    const url = new URL(request.url);
    if (url.host === "web.stremio.com") {
        if (url.pathname !== "/v.webm") return new Response(page, { headers: { "Content-Type": "text/html" } });
        const data = fs.readFileSync(videoFile);
        const [, from] = /bytes=(\d+)-/.exec(request.headers.get("range") ?? "") ?? [];
        const start = Number(from ?? 0);
        return new Response(data.subarray(start), { status: from ? 206 : 200, headers: {
            "Content-Type": "video/webm", "Accept-Ranges": "bytes", "Content-Length": String(data.length - start),
            ...(from ? { "Content-Range": `bytes ${start}-${data.length - 1}/${data.length}` } : {}),
        } });
    }
    if (url.host === "api.theintrodb.org") {
        lookups.push(url.search);
        return url.searchParams.get("episode") === "1"
            ? Response.json({ recap: [{ start_ms: 4000, end_ms: 14_000 }], intro: [{ start_ms: 14_000, end_ms: 60_000 }], credits: [{ start_ms: 500_000, end_ms: null }] })
            : new Response("", { status: 404 });
    }
    if (url.host === "api.strem.io") {
        const body = await request.json();
        accountCalls.push(url.pathname);
        if (body.authKey !== KEY) return Response.json({ error: { code: 1, message: "Session does not exist" } });
        return Response.json({ result: url.pathname.endsWith("Meta") ? [...library].map(([id, i]) => [id, i.at]) : body.ids.map((id) => library.get(id).item) });
    }
    return new Response("", { status: 404 });
}

// --- Test -----------------------------------------------------------------------------------------
async function run() {
    await new Promise((resolve) => discord.listen(pipe, resolve));
    const win = await until(() => BrowserWindow.getAllWindows()[0], "window");
    const js = (code) => win.webContents.executeJavaScript(code);
    await until(() => js("document.readyState === 'complete' && !!window.StremioEnhancedAPI").catch(() => false), "page");
    const go = (hash) => js(`location.hash = ${JSON.stringify(hash)}; 0`);
    const configure = async (cfg) => {
        await js(`localStorage.setItem("discordrichpresence", "true"); localStorage.setItem("discordCard", ${JSON.stringify(JSON.stringify(cfg))}); 0`);
        // The rest of the app follows the language of Stremio
        await js(`(() => { const p = JSON.parse(localStorage.getItem("profile") ?? "null") ?? {}; p.settings = { ...p.settings, interfaceLanguage: ${JSON.stringify(cfg.language ?? "eng")} }; localStorage.setItem("profile", JSON.stringify(p)); })()`);
        const loaded = new Promise((r) => win.webContents.once("did-finish-load", r));
        win.webContents.reload();
        await loaded;
    };
    // Position and pause of whichever player is in use
    let pos = 0, since = 0, paused = false, ticking = null;
    const mpv = (name, data) => win.webContents.send("stremio-shell-ipc-response", JSON.stringify({ args: ["mpv-prop-change", { name, data }] }));
    const player = useMpv ? {
        load: () => { pos = 0; since = Date.now(); paused = false; mpv("pause", false); mpv("path", "http://x/v.mkv"); mpv("duration", 600); ticking = setInterval(() => { if (!paused) mpv("time-pos", pos + (Date.now() - since) / 1000); }, 250); },
        seek: (s) => { mpv("seeking", true); pos = s; since = Date.now(); mpv("time-pos", s); mpv("seeking", false); },
        pause: () => { pos += (Date.now() - since) / 1000; paused = true; mpv("pause", true); },
        play: () => { since = Date.now(); paused = false; mpv("pause", false); },
        stop: () => { clearInterval(ticking); mpv("path", ""); },
    } : {
        load: () => {}, stop: () => {},
        seek: (s) => js(`document.querySelector("video").currentTime = ${s}; 0`),
        pause: () => js(`document.querySelector("video").pause()`),
        play: () => js(`document.querySelector("video").play()`),
    };
    const at = (c) => (c.timestamps?.start ? (c.at - c.timestamps.start) / 1000 : NaN);
    const ep = (n) => `#/player/s/${encodeURIComponent("https://a/manifest.json")}/${encodeURIComponent("https://b/manifest.json")}/series/tt0903747/${encodeURIComponent(`tt0903747:2:${n}`)}`;

    if (useMpv) assert.ok(require(path.join(root, "dist/controllers/mpvPlayerController.js")).mpvPlayerController.isAvailable(), "embedded mpv did not load");
    await step("off by default", async () => { await sleep(1000); assert.equal(cards.length, 0); });
    await step("menu, in the system language", async () => {
        const { CARD_TEXTS, resolveLang } = require(path.join(root, "dist/discord-card/texts.js"));
        const lang = resolveLang(app.getPreferredSystemLanguages()[0]);
        await configure({});
        await until(() => cards.at(-1)?.details === CARD_TEXTS[lang].menuDetails, `menu card in ${lang}`);
        await configure({ language: "pt-BR" }); // the rest of the test reads Portuguese texts
        await until(() => cards.at(-1)?.details === "Navegando no catálogo", "menu card in the chosen language");
    });
    await step("details page", async () => {
        await go("#/detail/series/tt0903747");
        const c = await until(() => cards.at(-1).details === "Vendo detalhes" && cards.at(-1), "details card");
        assert.equal(c.state, "Breaking Bad");
    });
    await step("playing: episode, 3 of 4, bar, buttons", async () => {
        await go(ep(3));
        await sleep(300);
        player.load();
        const c = await until(() => cards.at(-1).timestamps?.end && cards.at(-1), "playing card");
        assert.equal(c.details, "Breaking Bad");
        assert.equal(c.state, "T2:E3 · Episode name 3");
        assert.deepEqual(c.party.size, [3, 4]);
        assert.equal(c.buttons.length, 2);
        assert.ok(at(c) >= -0.5 && at(c) < 6, `position ${at(c)}`);
        assert.ok(Math.abs(c.timestamps.end - c.timestamps.start - 600_000) < 1500);
    });
    await step("seek", async () => {
        await player.seek(300);
        const c = await until(() => at(cards.at(-1)) > 290 && cards.at(-1), "seek", 25_000);
        assert.ok(at(c) < 330, `position ${at(c)}`);
    });
    await step("pause as text, with a clock that starts at the pause", async () => {
        await player.pause();
        const c = await until(() => /^Pausado em/.test(cards.at(-1).state) && cards.at(-1), "pause", 25_000);
        assert.match(c.state, /^Pausado em 5:\d\d de 10:00 · T2:E3 · Episode name 3$/);
        assert.ok(at(c) < 25 && !c.timestamps.end);
        const n = cards.length;
        await sleep(6500);
        assert.equal(cards.length, n, "nothing is sent while paused");
    });
    await step("Discord restarting brings the card back", async () => {
        const before = cards.length;
        for (const s of sockets) s.destroy();
        await until(() => cards.length > before, "card after a Discord restart", 30_000);
        assert.match(cards.at(-1).state, /^Pausado em/);
    });
    await step("next episode", async () => {
        player.stop();
        await go(ep(4));
        await sleep(300);
        player.load();
        await until(() => cards.at(-1).state === "T2:E4 · Episode name 4", "next episode", 30_000);
    });
    await step("never more than 5 updates in 20 s", () => {
        for (let i = 5; i < cards.length; i++) assert.ok(cards[i].at - cards[i - 5].at >= 19_900, `updates ${i - 5}-${i}: ${cards[i].at - cards[i - 5].at} ms`);
    });
    await step("skipping: a button by default; by itself when turned on, with a way back", async () => {
        player.stop();
        const position = () => (useMpv ? pos + (Date.now() - since) / 1000 : js(`document.querySelector("video")?.currentTime ?? 0`));
        const label = () => js(`document.getElementById("void-skip-button")?.textContent ?? ""`);
        const onSeek = (_e, name, value) => { if (name === "time-pos") player.seek(value); };
        if (useMpv) ipcMain.on("mpv-set-property", onSeek);
        await go("#/");
        await go(ep(1));
        await sleep(300);
        player.load();
        await until(async () => (await label()) === "Pular recapitulação", "only a button by default", 20_000);
        await sleep(1500);
        assert.ok((await position()) < 14, "nothing skipped by itself");
        player.stop();
        await js(`localStorage.setItem("skipSegments", "auto"); 0`);
        await go("#/");
        await go(ep(1));
        await sleep(300);
        player.load();
        await until(async () => (await position()) >= 59, "skip to the end of the intro", 20_000);
        assert.equal(await label(), "Recapitulação e abertura puladas · Voltar");
        assert.ok((await position()) < 70);
        await js(`document.getElementById("void-skip-button").click(); 0`);
        await until(async () => (await position()) < 30, "going back");
        await until(async () => (await label()) === "Pular recapitulação", "back at the recap, with the button");
        await sleep(1500);
        assert.ok((await position()) < 40, "not skipped again");
        await js(`document.getElementById("void-skip-button").click(); 0`);
        await until(async () => (await label()) === "Pular abertura", "the intro is not skipped by itself again");
        await js(`document.getElementById("void-skip-button").click(); 0`);
        await until(async () => (await position()) >= 59, "skip by button");
        await player.seek(505);
        await until(async () => (await label()) === "Pular créditos", "credits only get the button");
        assert.ok(lookups.some((q) => q.includes("imdb_id=tt0903747")));
        await js(`localStorage.setItem("enabledPlugins", '["tidb.plugin.js"]'); 0`);
        await until(async () => (await label()) === "", "no second button next to the plugin's");
        await js(`localStorage.setItem("enabledPlugins", "[]"); 0`);
        if (useMpv) ipcMain.off("mpv-set-property", onSeek);
    });
    await step("closing to the tray pauses the video, and the card says so", async () => {
        player.stop();
        const isPaused = () => (useMpv ? paused : js(`document.querySelector("video").paused`));
        const onPause = (_e, name, value) => { if (name === "pause" && value === true && !paused) player.pause(); };
        if (useMpv) ipcMain.on("mpv-set-property", onPause);
        await go("#/");
        await go(ep(2));
        await sleep(300);
        player.load();
        await until(() => /Episode name 2/.test(JSON.stringify(cards.at(-1))) && cards.at(-1).timestamps?.end, "playing", 30_000);
        await sleep(1000);
        assert.equal(await isPaused(), false);
        win.close();
        await until(() => !win.isVisible(), "tray");
        await until(isPaused, "pause", 5000);
        await until(() => /Episode name 2/.test(JSON.stringify(cards.at(-1))) && !cards.at(-1).timestamps?.end, "paused on the card", 30_000);
        await sleep(6000);
        assert.ok(!cards.at(-1).cleared, "and it stays");
        await player.play(); // with the keyboard's media keys, for example: not paused again
        await sleep(1500);
        assert.equal(await isPaused(), false);
        await player.pause();
        win.show();
        await until(() => /Episode name 2/.test(JSON.stringify(cards.at(-1))), "card still there", 30_000);
        // Closed while the video is still loading
        player.stop();
        await go("#/");
        await go(ep(3));
        win.close();
        await until(() => !win.isVisible(), "tray again");
        await sleep(300);
        player.load();
        await until(isPaused, "pause as soon as it starts", 5000);
        win.show();
        if (useMpv) ipcMain.off("mpv-set-property", onPause);
    });
    await step("the window has our name, and the tray brings the default theme back", async () => {
        assert.match(win.getTitle(), /The Void's Abyss Cinema$/);
        const active = () => js(`document.getElementById("activeTheme")?.getAttribute("href") ?? null`);
        await js(`document.head.insertAdjacentHTML("beforeend", '<link id="activeTheme" href="x.theme.css">'); localStorage.setItem("currentTheme", "x.theme.css"); 0`);
        assert.equal(await active(), "x.theme.css");
        win.webContents.send("fork:default-theme"); // what the tray item sends
        await until(async () => (await active()) === null, "default theme");
        assert.equal(await js(`localStorage.getItem("currentTheme")`), "Default");
    });
    await step("privacy", async () => {
        player.stop();
        const from = cards.length; // reloading stays in the player, so the private card may come right away
        await configure({ privacy: true, language: "en" });
        await go("#/");
        await go(ep(2));
        await sleep(300);
        player.load();
        const c = await until(() => cards.length > from && cards.at(-1).details === "Watching something on Stremio" && cards.at(-1), "private card", 30_000);
        assert.doesNotMatch(JSON.stringify(c), /Breaking|tt0903747|Episode/);
    });
    await step("other devices: taken from the account, only when turned on", async () => {
        player.stop();
        assert.deepEqual(accountCalls, []);
        await go("#/");
        await sleep(500);
        push("tt5", "tt5", 0, 600_000);
        await configure({ otherDevices: true, language: "pt-BR" });
        const c = await until(() => cards.at(-1).details === "On the phone" && cards.at(-1), "other device", 45_000);
        assert.equal(c.assets.small_text, "Assistindo em outro aparelho");
        assert.ok(at(c) >= 599 && at(c) < 660, `position ${at(c)}`);
    });
    await step("settings on screen", async () => {
        await go("#/settings/enhanced/integrations");
        const labels = await until(() => js(`[...document.querySelectorAll("[id^=discordCard-]")].map((e) => e.id).length >= 9 && document.querySelector("#enhanced").innerText`), "settings panel");
        assert.match(labels, /Modo privacidade/);
        await js(`document.getElementById("discordCard-privacy").scrollIntoView(); 0`);
        await sleep(300);
        fs.mkdirSync(path.join(__dirname, "screenshots"), { recursive: true });
        fs.writeFileSync(path.join(__dirname, "screenshots", "discord-card-settings.png"), (await win.webContents.capturePage()).toPNG());
        await js(`document.getElementById("discordCard-privacy").click(); 0`);
        const c = await until(() => cards.at(-1).details === "Assistindo algo no Stremio" && cards.at(-1), "privacy applied live", 30_000);
        assert.doesNotMatch(JSON.stringify(c), /phone|tt5/);
        const cfg = JSON.parse(await js(`localStorage.getItem("discordCard")`));
        assert.deepEqual([cfg.privacy, cfg.otherDevices], [true, true]);
    });
    await step("turning it off removes the card", async () => {
        await js(`document.getElementById("discordrichpresence").click(); 0`);
        await until(() => sockets.size === 0, "disconnection");
    });
    await step("the session is neither in the log nor in files of the card", () => {
        assert.ok(!output.join("").includes(KEY));
        for (const e of fs.readdirSync(userData, { withFileTypes: true })) {
            if (e.isFile()) assert.ok(!fs.readFileSync(path.join(userData, e.name)).includes(KEY), e.name);
        }
    });
}

app.whenReady().then(async () => {
    session.defaultSession.protocol.handle("https", answer);
    if (!useMpv) {
        require("node:child_process").execFileSync("ffmpeg", ["-loglevel", "error", "-f", "lavfi", "-i", "color=c=black:s=64x36:r=2:d=600", "-c:v", "libvpx", "-g", "4", videoFile]);
    }
    run().then(() => "passed", (err) => { console.error("[card] FAIL", err); return "failed"; }).then((result) => {
        fs.writeFileSync(process.env.CARD_TEST_RESULT, result);
        discord.close();
        for (const s of sockets) s.destroy();
        // Same as "Quit" in the tray
        require(path.join(root, "dist/controllers/trayController.js")).trayController.markQuitting();
        app.quit();
    });
});
require(path.join(root, "dist/main.js"));
