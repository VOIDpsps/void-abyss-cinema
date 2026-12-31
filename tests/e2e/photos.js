// SPDX-License-Identifier: GPL-3.0-only
// Takes again the pictures of the README that show our own screens, with invented titles, in
// Portuguese. Not here, because they were taken by hand with a real library: the home screen and the
// themes (home.jpg, wide-covers.jpg, theme-*.jpg), title details (details.jpg), the year (year.jpg), and the
// player (player-*.jpg, pip.jpg), with a film in the public domain.
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run photos
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { app } = require("electron");
if (app) app.commandLine.appendSwitch("force-device-scale-factor", "2");
const { onStremioWeb } = require("./stremio-web");
const docs = path.join(__dirname, "../../docs");

onStremioWeb(__filename, "photos", async ({ win, js, go, until, sleep, startWith, board, language, libraryItem, installAddon }) => {
    win.setSize(1440, 1000);
    const items = Object.fromEntries([libraryItem(0, "movie", "", 104, 118), libraryItem(1, "series", "1:3", 940, 52), libraryItem(2, "series", "2:7", 2310, 52), libraryItem(3, "movie", "", 95, 116), libraryItem(4, "series", "1:1", 610, 49), libraryItem(5, "series", "3:10", 370, 52)]);
    const has = (sel) => until(() => js(`!!document.querySelector(${JSON.stringify(sel)})`), sel);
    /** `first` to `last` (the end of the window when it does not fit), with a little room around. */
    const photo = async (name, first, last = first, height = 900, room = 12) => {
        await js(`document.querySelector(${JSON.stringify(first)}).scrollIntoView({ block: "start" }); 0`);
        await js(`document.activeElement?.blur(); 0`);
        await sleep(1200);
        const r = await js(`(() => { const a = document.querySelector(${JSON.stringify(first)}).getBoundingClientRect(), b = document.querySelector(${JSON.stringify(last)}).getBoundingClientRect(); return { x: a.x, y: a.y, width: Math.max(a.width, b.width), bottom: Math.min(b.bottom, innerHeight) }; })()`);
        const image = await win.webContents.capturePage({ x: Math.round(r.x - room), y: Math.round(r.y - room), width: Math.round(r.width + 2 * room), height: Math.round(Math.min(r.bottom - r.y, height) + 2 * room) });
        fs.writeFileSync(path.join(docs, `${name}.jpg`), image.toJPEG(86));
        console.log(`[photos] ${name} ${JSON.stringify(image.getSize())}`);
    };
    await startWith({ library: JSON.stringify({ uid: null, items: {} }), library_recent: JSON.stringify({ uid: null, items }), voidWelcome: null, voidLook: null, voidOwnColor: "#1f8a8a", currentTheme: "void:void-dark", discordrichpresence: "true" });
    await board();
    await language("pt-BR");
    await has("#voidWelcome[open]");
    await photo("welcome", "#voidWelcome", "#voidWelcome", 900, 0);
    await js(`document.querySelector("#voidWelcome").close(); 0`);

    await go("#/settings/enhanced/themes");
    await has("#voidThemes");
    await photo("settings-themes", "#voidThemes", "#voidThemes", 690);
    await go("#/settings/integrations");
    await has("#voidDetails-key");
    await photo("settings", ".enhanced-merged .enhanced-page", ".enhanced-merged .enhanced-page", 760);
    await go("#/settings/player");
    await has("#skipSegments");
    // From the font of the subtitles on
    await until(() => js(`(() => { const row = [...document.querySelectorAll(".enhanced-merged .enhanced-page *")].find((o) => o.textContent.trim() === "Fonte da legenda")?.closest(".enhanced-option, [class*=option-container], [class*=option]:has(select), [class*=option]:has(input)"); if (row) row.id ||= "photoFont"; return row?.id; })()`), "font");
    const font = await js(`[...document.querySelectorAll(".enhanced-merged .enhanced-page *")].find((o) => o.textContent.trim() === "Fonte da legenda").closest("[id]").id`);
    await photo("player", `#${font}`, ".enhanced-merged .enhanced-page", 620);
    await go("#/settings/enhanced/controller");
    await has("#enhancedControllerGlyphSelect");
    await photo("controller", `#enhanced [data-category="controller"] .enhanced-subsection-title`, "#enhanced", 620);

    // The sources, with an invented title and sites that do not exist
    const source = (name, release, seeds, size, site, flags = "") => ({ infoHash: Math.random().toString(16).slice(2).padEnd(40, "0"), fileIdx: 0, name: `Exemplo\n${name}`, description: `${release}\n👤 ${seeds} 💾 ${size} ⚙️ ${site}${flags && `\n${flags}`}` });
    await installAddon([
        source("4k DV | HDR10+", "Abissal.2026.2160p.WEB-DL.DV.HDR10+.H.265", 212, "14.2 GB", "Acervo", "🇧🇷 / 🇬🇧"),
        source("4k HDR", "Abissal.2026.2160p.WEB-DL.HDR.H.265", 96, "9.8 GB", "Cinemateca", "🇬🇧"),
        source("4k", "Abissal.2026.2160p.WEB-DL.H.265", 18, "7.4 GB", "Acervo"),
        ...Array.from({ length: 12 }, (_, i) => source("1080p", "Abissal.2026.1080p.WEB-DL.H.264", 310 - i * 25, "3.6 GB", "Cinemateca", "🇧🇷")),
        ...Array.from({ length: 5 }, (_, i) => source("720p", "Abissal.2026.720p.WEB-DL.H.264", 78 - i * 15, "1.1 GB", "Acervo")),
    ]);
    await js(`localStorage.setItem("voidQuality", "4k"); 0`);
    await go("#/detail/movie/tt10000010/tt10000010");
    await until(() => js(`document.querySelector(".void-quality[aria-expanded=true]")?.dataset.quality === "4k"`), "sources");
    await photo("sources", '[class*="streams-"]:has(.void-quality)', '[class*="streams-"] [class*="groups-"] > :last-child', 720);

    // The downloads: two that ended and one on its way, from a server on this PC. The folder is written as on Windows
    const MB = 1024 * 1024, folder = fs.mkdtempSync(path.join(os.tmpdir(), "photos-"));
    const server = http.createServer((req, res) => {
        const [size, fast] = req.url.slice(1).split("/").map(Number);
        res.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": size * MB });
        let sent = 0;
        const more = () => { if (res.destroyed) return; if (sent === size) return res.end(); res.write(Buffer.alloc(MB), () => { sent++; setTimeout(more, sent < fast ? 0 : 90); }); };
        more();
    });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    app.setPath("downloads", folder);
    const { downloadController } = require("../../dist/controllers/downloadController");
    const { createDownloadRequest } = require("../../dist/utils/StreamDownload");
    const add = async (id, size, fast, name, more = {}) => {
        const request = createDownloadRequest({ url: `http://127.0.0.1:${server.address().port}/${size}/${fast}`, videoId: id, metaId: id, type: "movie", name, ...more }, null);
        const [answer] = await downloadController.enqueueRequests([request]);
        if (!answer.success) throw new Error(answer.error);
        return request.id;
    };
    const ended = async (id) => { await until(() => downloadController.getJobById(id)?.state === "completed", "a download", 60_000); };
    await ended(await add("tt1", 412, 412, "Maré Alta", { type: "series", season: 1, episode: 3 }));
    await ended(await add("tt2", 734, 734, "Horizonte"));
    const going = await add("tt3", 1480, 640, "Abissal");
    await go("#/settings/enhanced/downloads");
    const PAGE = "#enhanced .enhanced-category[data-category=downloads]";
    await until(() => js(`/4\\d%/.test(document.querySelector("${PAGE}")?.innerText ?? "")`), "progress", 60_000);
    await sleep(4000); // the notices of the start are gone
    await js(`(() => { const walk = document.createTreeWalker(document.querySelector("${PAGE}"), 4); for (let n; (n = walk.nextNode());) if (n.data.includes(${JSON.stringify(folder)})) n.data = n.data.replaceAll(${JSON.stringify(folder)}, "D:/Videos").replaceAll(/(D:[^·(]*)/g, (p) => p.replaceAll("/", "\\\\")); })()`);
    await photo("downloads", PAGE, PAGE, 640);
    downloadController.cancelJob(going);
    server.closeAllConnections(); server.close();
    fs.rmSync(folder, { recursive: true, force: true });
});
