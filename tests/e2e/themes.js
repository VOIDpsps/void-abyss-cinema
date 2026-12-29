// SPDX-License-Identifier: GPL-3.0-only
// The app's own themes on the real Stremio interface, offline: the app opens a local build of
// Stremio Web (github.com/Stremio/stremio-web, "pnpm build") with an invented catalog.
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run test:e2e:themes
//
// Checks that choosing, reloading and leaving a theme works; saves pictures in tests/e2e/screenshots.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "../..");
const build = path.resolve(process.env.STREMIO_WEB_BUILD ?? path.join(root, "../stremio-web/build"));

if (!process.versions.electron) {
    if (!fs.existsSync(path.join(build, "index.html"))) { console.error(`No Stremio Web build in ${build}`); process.exit(1); }
    const env = { ...process.env, THEME_TEST_RESULT: path.join(fs.mkdtempSync(path.join(os.tmpdir(), "theme-result-")), "result") };
    delete env.ELECTRON_RUN_AS_NODE;
    const args = [__filename, "--no-stremio-server", "--test-bridge", ...(process.platform === "linux" ? ["--no-sandbox"] : [])];
    require("node:child_process").spawnSync(require("electron"), args, { stdio: "inherit", env, timeout: 280_000 });
    process.exit(fs.existsSync(env.THEME_TEST_RESULT) ? 0 : 1);
}

const { app, session, BrowserWindow } = require("electron");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "theme-e2e-"));
const userData = path.join(dir, "user");
fs.mkdirSync(userData);
process.env.APPDATA = process.env.XDG_CONFIG_HOME = dir;
app.commandLine.appendSwitch("user-data-dir", userData);
app.setPath("userData", userData);
fs.writeFileSync(path.join(userData, "player-settings.json"), JSON.stringify({ videoPlayer: "html5" }));
const shots = path.join(__dirname, "screenshots");
fs.mkdirSync(shots, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, label, ms = 25_000) {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) {
        const v = await Promise.resolve().then(fn).catch(() => null);
        if (v) return v;
    }
    throw new Error(`Timed out waiting for ${label}`);
}
const step = async (name, fn) => { await fn(); console.log(`[themes] PASS ${name}`); };

const NAMES = ["Abyssal", "Station Nine", "The Cartographers", "Salt and Rust", "Night Line", "Upstairs Neighbors", "Glass Lighthouse", "Two Winters", "Route 88", "Almost Sunday", "Last Harvest", "Hotel Mirage"];
const ART = ["#d8643a", "#8fb3a5", "#1f5a63", "#e3b341", "#b24a5c", "#5a628c", "#c4552d", "#7f9db3", "#3e4a2b", "#e58f8a", "#29352f", "#8a5a3a"];
const metas = (type) => NAMES.map((name, i) => ({ id: `tt${type === "movie" ? 1 : 2}00000${10 + i}`, type, name, poster: `https://images.metahub.space/poster/${i}`, background: `https://images.metahub.space/background/${i}`, description: "An invented title, only for this test.", releaseInfo: "2026", imdbRating: "7.7", runtime: "118 min", genres: ["Drama", "Mystery"] }));
const svg = (n, wide) => { const c = ART[n % 12], d = ART[(n + 5) % 12]; const [w, h] = wide ? [1280, 720] : [300, 450]; return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${c}"/><circle cx="${w * 0.65}" cy="${h * 0.35}" r="${h * 0.18}" fill="${d}"/><path d="M0 ${h * 0.7}L${w * 0.35} ${h * 0.5}L${w * 0.6} ${h * 0.68}L${w} ${h * 0.45}V${h}H0z" fill="#0008"/></svg>`; };
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ttf": "font/ttf", ".woff2": "font/woff2" };
const cors = { "Access-Control-Allow-Origin": "*" };

function answer(request) {
    const url = new URL(request.url);
    const json = (o) => Response.json(o, { headers: cors });
    if (url.host === "web.stremio.com") {
        const file = path.join(build, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname));
        if (!file.startsWith(build) || !fs.existsSync(file) || url.pathname.includes("service-worker")) return new Response("", { status: 404 });
        return new Response(fs.readFileSync(file), { headers: { "Content-Type": MIME[path.extname(file)] ?? "application/octet-stream" } });
    }
    if (url.host === "images.metahub.space") return new Response(svg(Number(url.pathname.split("/")[2]) || 0, url.pathname.includes("background")), { headers: { "Content-Type": "image/svg+xml", ...cors } });
    if (/cinemeta/.test(url.host)) {
        const [, type] = /\/catalog\/(movie|series)\//.exec(url.pathname) ?? [];
        if (type) return json({ metas: metas(type) });
        const [, t, id] = /\/meta\/(\w+)\/(tt\d+)/.exec(url.pathname) ?? [];
        if (id) return json({ meta: metas(t).find((m) => m.id === id) });
    }
    return new Response("", { status: 404, headers: cors });
}

async function run() {
    const win = await until(() => BrowserWindow.getAllWindows()[0], "window");
    win.setSize(1440, 860);
    const js = (code) => win.webContents.executeJavaScript(code);
    const shot = async (name) => { await sleep(900); fs.writeFileSync(path.join(shots, `theme-${name}.png`), (await win.webContents.capturePage()).toPNG()); };
    const go = (hash) => js(`location.hash = ${JSON.stringify(hash)}; 0`);
    const reload = async () => { const done = new Promise((r) => win.webContents.once("did-finish-load", r)); win.webContents.reload(); await done; };
    const player = `#/player/${encodeURIComponent(require("node:zlib").deflateSync(JSON.stringify({ url: "https://web.stremio.com/v.webm" })).toString("base64"))}`;
    const accent = () => js(`getComputedStyle(document.documentElement).getPropertyValue("--accent-background-color")`);
    const scheme = () => js(`document.documentElement.dataset.colorScheme`);

    await until(() => js(`!!window.StremioEnhancedAPI && document.querySelectorAll('[class*="meta-item"]').length > 5 || location.hash.includes("intro")`), "Stremio", 60_000);
    if (await js(`location.hash.includes("intro")`)) await go("#/");
    await until(() => js(`document.querySelectorAll('[class*="meta-item"]').length > 5`), "board");
    const before = [await accent(), await scheme()];
    await shot("default-board");

    await go("#/settings/enhanced/themes");
    await until(() => js(`document.querySelectorAll("#voidThemes button").length === 16`), "16 themes");
    const ids = await js(`[...document.querySelectorAll("#voidThemes button")].map((b) => b.dataset.void)`);
    for (const id of ids) {
        const name = id.slice(5);
        await step(id, async () => {
            await go("#/settings/enhanced/themes");
            await until(() => js(`document.querySelectorAll("#voidThemes button").length === 16`), "themes page");
            await js(`document.querySelector('[data-void="${id}"]').click(); 0`);
            await until(async () => (await js(`localStorage.getItem("currentTheme")`)) === id, "theme saved");
            assert.equal(await js(`document.querySelectorAll('#voidThemes [aria-pressed="true"]').length`), 1);
            assert.equal(await scheme(), id.endsWith("light") ? "light" : "dark");
            assert.match(await accent(), /oklch/);
            await shot(`${name}-settings`);
            if (/void|pink/.test(name)) {
                for (const page of ["general", "player"]) {
                    await go(`#/settings/enhanced/${page}`);
                    await shot(`${name}-${page}`);
                }
            }
            await go("#/");
            await until(() => js(`document.querySelectorAll('[class*="meta-item"]').length > 5`), "board");
            await shot(`${name}-board`);
            if (/void|pink|sky-light/.test(name)) {
                await go("#/detail/movie/tt10000010/tt10000010");
                await until(() => js(`location.hash.includes("/detail/") && document.querySelector("#app").innerText.includes("118 min")`), "details");
                await shot(`${name}-details`);
                await go(player);
                await until(() => js(`!!document.querySelector('[class*="control-bar"]')`), "player");
                await shot(`${name}-player`);
            }
        });
    }
    await step("the theme is still there after a restart", async () => {
        await reload();
        await until(async () => /oklch/.test(await accent()), "theme after reload");
        await until(async () => (await scheme()) === (ids.at(-1).endsWith("light") ? "light" : "dark"), "scheme after reload");
        await sleep(1500); // Stremio applies its own theme late: ours must stay
        assert.equal(await scheme(), ids.at(-1).endsWith("light") ? "light" : "dark");
        assert.equal(await js(`document.documentElement.hasAttribute("data-seasonal")`), false);
    });
    await step("going back to the default leaves nothing behind", async () => {
        win.webContents.send("fork:default-theme");
        await until(async () => (await js(`localStorage.getItem("currentTheme")`)) === "Default", "default");
        assert.deepEqual([await accent(), await scheme()], before);
    });
}

app.whenReady().then(() => session.defaultSession.protocol.handle("https", answer));
require(path.join(root, "dist/main.js"));
app.whenReady().then(run).then(() => fs.writeFileSync(process.env.THEME_TEST_RESULT, "passed"), (e) => console.error("[themes] FAIL", e)).finally(() => app.exit(0));
