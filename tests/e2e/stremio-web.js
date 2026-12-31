// SPDX-License-Identifier: GPL-3.0-only
// Opens the app on the real Stremio interface, offline: a local build of Stremio Web
// (github.com/Stremio/stremio-web, "pnpm build") with an invented catalog and library.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const root = path.resolve(__dirname, "../..");
const build = path.resolve(process.env.STREMIO_WEB_BUILD ?? path.join(root, "../stremio-web/build"));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, label, ms = 25_000) {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) {
        const v = await Promise.resolve().then(fn).catch(() => null);
        if (v) return v;
    }
    throw new Error(`Timed out waiting for ${label}`);
}

const NAMES = ["Abyssal", "Station Nine", "The Cartographers", "Salt and Rust", "Night Line", "Upstairs Neighbors", "Glass Lighthouse", "Two Winters", "Route 88", "Almost Sunday", "Last Harvest", "Hotel Mirage"];
const ART = ["#d8643a", "#8fb3a5", "#1f5a63", "#e3b341", "#b24a5c", "#5a628c", "#c4552d", "#7f9db3", "#3e4a2b", "#e58f8a", "#29352f", "#8a5a3a"];
/** Long enough to be wider than its column. */
const LONG = "The Further Adventures of the Last Cartographer";
const metas = (type, names = NAMES) => names.map((name, i) => ({ id: `tt${type === "movie" ? 1 : 2}00000${10 + i}`, type, name, poster: `https://images.metahub.space/poster/medium/tt${10 + i}/img`, background: `https://images.metahub.space/background/medium/tt${10 + i}/img`, description: "An invented title, only for this test.", releaseInfo: "2026", imdbRating: "7.7", runtime: "118 min", genres: ["Drama", "Mystery"], links: [{ name: "7.7", category: "imdb", url: "https://imdb.com/title/tt1" }] }));
function picture(kind, n) {
    const c = ART[n % 12], d = ART[(n + 5) % 12];
    if (kind === "logo") return `<svg xmlns="http://www.w3.org/2000/svg" width="${NAMES[n % 12].length * 46}" height="90"><text x="0" y="72" font-family="Arial" font-weight="900" font-size="76" fill="#fff">${NAMES[n % 12]}</text></svg>`;
    const [w, h] = kind === "background" ? [1280, 720] : [300, 440];
    const title = kind === "poster" ? `<text x="20" y="410" font-family="Arial" font-weight="900" font-size="34" fill="#fff">${NAMES[n % 12].split(" ").at(-1)}</text>` : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${c}"/><circle cx="${w * 0.65}" cy="${h * 0.35}" r="${h * 0.18}" fill="${d}"/><path d="M0 ${h * 0.7}L${w * 0.35} ${h * 0.5}L${w * 0.6} ${h * 0.68}L${w} ${h * 0.45}V${h}H0z" fill="#0008"/>${title}</svg>`;
}
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ttf": "font/ttf", ".woff2": "font/woff2" };
const cors = { "Access-Control-Allow-Origin": "*" };

function answer(request) {
    const url = new URL(request.url);
    const json = (o) => Response.json(o, { headers: cors });
    if (url.host === "web.stremio.com") {
        if (url.pathname === "/blank") return new Response("<!doctype html><title>blank</title>", { headers: { "Content-Type": "text/html" } });
        const file = path.join(build, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname));
        if (!file.startsWith(build) || !fs.existsSync(file) || url.pathname.includes("service-worker")) return new Response("", { status: 404 });
        return new Response(fs.readFileSync(file), { headers: { "Content-Type": MIME[path.extname(file)] ?? "application/octet-stream" } });
    }
    if (url.host === "images.metahub.space") {
        const [, kind, , id] = url.pathname.split("/");
        const n = (Number(id.slice(-2)) || 10) - 10;
        // One title has no wide picture: the poster must fill the space
        if (n === 5 && kind !== "poster") return new Response("", { status: 404, headers: cors });
        return new Response(picture(kind, n), { headers: { "Content-Type": "image/svg+xml", ...cors } });
    }
    if (/cinemeta/.test(url.host)) {
        // Stremio asks here for the last episodes of the library
        if (url.pathname.includes("/last-videos/")) return json({ metasDetailed: [{ ...metas("series")[2], videos: [1, 2].map((e) => ({ id: `tt20000012:1:${e}`, title: "Spoiler", season: 1, episode: e, released: new Date(Date.now() - (e === 1 ? 30 * 86400_000 : 60_000)).toISOString() })) }] });
        const [, type] = /\/catalog\/(movie|series)\//.exec(url.pathname) ?? [];
        // By year: only in Discover, with titles that no other page has
        if (/\/year\//.test(url.pathname)) return json({ metas: metas(type, [LONG, ...NAMES.slice(1)]).map((m, i) => ({ ...m, id: `tt100000${50 + i}` })) });
        if (type) return json({ metas: metas(type, /\/imdbRating/.test(url.pathname) || type === "movie" ? [...NAMES.slice(0, 7), LONG, ...NAMES.slice(8)] : NAMES) });
        const [, t, id] = /\/meta\/(\w+)\/(tt\d+)/.exec(url.pathname) ?? [];
        // One series has an episode, with a page of its own
        const videos = id === "tt20000012" ? [{ id: `${id}:1:1`, title: "The First Map", season: 1, episode: 1, released: "2025-07-31T00:00:00.000Z", overview: "An invented episode, only for this test.", thumbnail: "https://images.metahub.space/background/medium/tt13/img" }] : undefined;
        if (id) return json({ meta: { ...metas(t).find((m) => m.id === id), videos } });
    }
    // An addon with one source, for the tests that install it
    if (url.host === "addon.example" && globalThis.e2eSource) return json(url.pathname === "/manifest.json" ? ADDON.manifest : { streams: [].concat(globalThis.e2eSource).map((s) => (typeof s === "string" ? { url: s, name: "Fonte", description: "Uma fonte de teste" } : s)) });
    if (url.host === "api.themoviedb.org") return tmdb(url, request, json);
    // Only movies here: when the credits begin
    if (url.host === "api.theintrodb.org" && !url.searchParams.has("season")) return json({ type: "movie", credits: [{ start_ms: 1_200_000, end_ms: 1_380_000 }] });
    if (url.host === "image.tmdb.org") return new Response(picture("poster", Number(/(\d+)\./.exec(url.pathname)?.[1]) || 0), { headers: { "Content-Type": "image/svg+xml", ...cors } });
    return new Response("", { status: 404, headers: cors });
}

const ADDON = { transportUrl: "https://addon.example/manifest.json", transportName: "", flags: {}, manifest: { id: "example.addon", version: "1.0.0", name: "Example", description: "", resources: ["stream"], types: ["movie", "series"], idPrefixes: ["tt"], catalogs: [] } };
const TMDB_KEY = "0123456789abcdef0123456789abcdef";
const PEOPLE = ["Lena Marsh", "Tomás Quintela", "Aiko Mori", "Rui Barreto", "Nadia Osei", "Per Lindqvist", "Carla Duarte", "Ines Falk"];
/** A made-up TMDB with the shape of the real answers. */
function tmdb(url, request, json) {
    if (url.searchParams.get("api_key") !== TMDB_KEY) return new Response("{}", { status: 401, headers: cors });
    const pt = url.searchParams.get("language") === "pt-BR";
    if (url.pathname === "/3/configuration") return json({ images: {} });
    const [, imdb] = /^\/3\/find\/(tt\d+)$/.exec(url.pathname) ?? [];
    if (imdb) return json({ movie_results: imdb.startsWith("tt1") ? [{ id: 11 }] : [], tv_results: imdb.startsWith("tt2") ? [{ id: 22 }] : [] });
    if (/external_ids$/.test(url.pathname)) return json({ imdb_id: "tt10000013" });
    const [, kind] = /^\/3\/(movie|tv)\/\d+$/.exec(url.pathname) ?? [];
    if (!kind) return new Response("{}", { status: 404, headers: cors });
    const cast = PEOPLE.map((name, i) => ({ name, profile_path: i === 3 ? null : `/person${i}.jpg`, ...(kind === "tv" ? { roles: [{ character: `Papel ${i + 1}` }] } : { character: `Papel ${i + 1}` }) }));
    return json({
        overview: pt ? "Um título inventado, só para este teste, com a sinopse em português. Uma cartógrafa volta à ilha onde cresceu para refazer um mapa que ninguém consegue terminar." : "An invented title.",
        ...(kind === "movie" && { keywords: { keywords: [{ id: 1, name: "map" }, { id: 179430, name: "aftercreditsstinger" }] } }),
        [kind === "tv" ? "aggregate_credits" : "credits"]: { cast },
        recommendations: { results: NAMES.slice(3, 12).map((name, i) => ({ id: 100 + i, media_type: "movie", title: name, release_date: `20${10 + i}-05-01`, poster_path: `/poster${i + 3}.jpg` })) },
    });
}

/** An item of the library, half watched. Times in minutes. */
const libraryItem = (n, type, video, at, of) => {
    const id = `tt${type === "movie" ? 1 : 2}00000${10 + n}`;
    const when = new Date(Date.now() - (n + 1) * 3_600_000).toISOString();
    return [id, {
        _id: id, name: NAMES[n], type, poster: `https://images.metahub.space/poster/medium/${id}/img`, posterShape: "poster", removed: false, temp: false, _ctime: when, _mtime: when,
        state: { lastWatched: when, timeWatched: at * 60_000, timeOffset: at * 60_000, overallTimeWatched: at * 60_000, timesWatched: 0, flaggedWatched: 0, duration: of * 60_000, video_id: video ? `${id}:${video}` : id, watched: null, noNotif: false },
        behaviorHints: { defaultVideoId: null, featuredVideoId: null, hasScheduledVideos: false },
    }];
};

/** Runs `test({ win, js, go, shot, step, reload })` inside the app and exits with its result. */
function onStremioWeb(testFile, name, test, { mpv = false, transparent = false } = {}) {
    if (!process.versions.electron) {
        if (!fs.existsSync(path.join(build, "index.html"))) { console.error(`No Stremio Web build in ${build}`); process.exit(1); }
        const env = { ...process.env, WEB_TEST_RESULT: path.join(fs.mkdtempSync(path.join(os.tmpdir(), "web-result-")), "result") };
        delete env.ELECTRON_RUN_AS_NODE;
        const args = [testFile, "--no-stremio-server", "--test-bridge", ...(process.platform === "linux" ? ["--no-sandbox"] : [])];
        require("node:child_process").spawnSync(require("electron"), args, { stdio: "inherit", env, timeout: 280_000 });
        process.exit(fs.existsSync(env.WEB_TEST_RESULT) ? 0 : 1);
    }
    const { app, session, BrowserWindow } = require("electron");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "web-e2e-"));
    const userData = path.join(dir, "user");
    fs.mkdirSync(userData);
    process.env.APPDATA = process.env.XDG_CONFIG_HOME = dir;
    app.commandLine.appendSwitch("user-data-dir", userData);
    app.setPath("userData", userData);
    fs.writeFileSync(path.join(userData, "player-settings.json"), JSON.stringify({ videoPlayer: mpv ? "mpv" : "html5" }));
    if (transparent) fs.writeFileSync(path.join(userData, "transparency"), "1");
    const shots = path.join(__dirname, "screenshots");
    fs.mkdirSync(shots, { recursive: true });

    app.whenReady().then(async () => {
        session.defaultSession.protocol.handle("https", answer);
        const win = await until(() => BrowserWindow.getAllWindows()[0], "window");
        win.setSize(1440, 860);
        const js = (code) => win.webContents.executeJavaScript(code);
        const loaded = () => new Promise((r) => win.webContents.once("did-finish-load", r));
        const t = {
            win, js, sleep, until, libraryItem,
            go: (hash) => js(`location.hash = ${JSON.stringify(hash)}; 0`),
            shot: async (what) => { await sleep(900); fs.writeFileSync(path.join(shots, `${name}-${what}.png`), (await win.webContents.capturePage()).toPNG()); },
            step: async (what, fn) => { await fn(); console.log(`[${name}] PASS ${what}`); },
            reload: async () => { const done = loaded(); win.webContents.reload(); await done; },
            /** Starts again with this in localStorage; written from a blank page, or Stremio saves over it. */
            startWith: async (values) => {
                let done = loaded(); void win.loadURL("https://web.stremio.com/blank"); await done;
                await js(`for (const [k, v] of Object.entries(${JSON.stringify(values)})) v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); 0`);
                done = loaded(); void win.loadURL("https://web.stremio.com/"); await done;
            },
            /** An addon that offers this address for every title, or these sources. */
            installAddon: async (source) => {
                globalThis.e2eSource = source;
                await js(`window.__permanentCore.dispatch({ action: "Ctx", args: { action: "InstallAddon", args: ${JSON.stringify(ADDON)} } }); 0`);
                await until(() => js(`(localStorage.getItem("profile") ?? "").includes("addon.example")`), "addon");
            },
            /** The big banner of the board, filled by the first row (Stremio's own feed is not served here). */
            banner: async () => {
                const spotlight = { enabled: true, showCatalogRows: true, catalogs: [{ base: "https://v3-cinemeta.strem.io/manifest.json", path: { resource: "catalog", type: "movie", id: "top", extra: [] } }] };
                await js(`Promise.resolve(window.__permanentCore.getState("ctx")).then((c) => window.__permanentCore.dispatch({ action: "Ctx", args: { action: "UpdateSettings", args: { ...c.profile.settings, boardSpotlight: ${JSON.stringify(spotlight)} } } })).then(() => 0)`);
                await until(() => js(`!!document.querySelector('section[class*="spotlight-"] [class*="pager-"]')`), "banner");
            },
            /** What Stremio's own language option does. */
            language: async (code) => {
                await js(`Promise.resolve(window.__permanentCore.getState("ctx")).then((c) => window.__permanentCore.dispatch({ action: "Ctx", args: { action: "UpdateSettings", args: { ...c.profile.settings, interfaceLanguage: ${JSON.stringify(code)} } } })).then(() => 0)`);
                await until(() => js(`JSON.parse(localStorage.getItem("profile"))?.settings?.interfaceLanguage === ${JSON.stringify(code)}`), `language ${code}`);
                await sleep(500);
            },
            board: () => until(() => js(`document.querySelectorAll('[class*="meta-item-container"]').length > 5`), "the home screen", 60_000),
        };
        await until(() => js(`!!window.StremioEnhancedAPI && (document.querySelectorAll('[class*="meta-item"]').length > 5 || location.hash.includes("intro"))`), "Stremio", 60_000);
        if (await js(`location.hash.includes("intro")`)) await t.go("#/");
        await t.board();
        await test(t);
    }).then(() => fs.writeFileSync(process.env.WEB_TEST_RESULT, "passed"), (e) => console.error(`[${name}] FAIL`, e)).finally(() => app.exit(0));
    require(path.join(root, "dist/main.js"));
}
module.exports = { onStremioWeb };
