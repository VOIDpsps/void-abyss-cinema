// SPDX-License-Identifier: GPL-3.0-only
// What this app adds to the menus of Stremio's player, and the downloads, on the real embedded mpv.
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run test:e2e:player
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const zlib = require("node:zlib");
const { onStremioWeb } = require("./stremio-web");
const { serveMedia } = require("./media-server");
const root = path.resolve(__dirname, "../..");

if (process.versions.electron) {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "player-e2e-")), "video.mkv");
    const srt = file.replace("mkv", "srt");
    fs.writeFileSync(srt, "1\n00:00:00,000 --> 00:09:00,000\nUma legenda de exemplo\n");
    const color = "gradients=s=1280x720:c0=0x1f4a5a:c1=0xc9825e:c2=0x2a1f3a:nb_colors=3:speed=0.004:d=120:r=12";
    execFileSync("ffmpeg", ["-loglevel", "error", "-f", "lavfi", "-i", color, "-f", "lavfi", "-i", "sine=frequency=200:duration=120", "-i", srt, "-t", "120", "-map", "0:v", "-map", "1:a", "-map", "2", "-c:v", "mpeg4", "-q:v", "9", "-c:a", "aac", "-c:s", "srt", "-metadata:s:s:0", "language=por", file]);
    process.env.E2E_MEDIA_FILE = file;
    // As long as a movie has to be, with next to nothing in it
    process.env.E2E_MOVIE = file.replace("video", "movie");
    execFileSync("ffmpeg", ["-loglevel", "error", "-f", "lavfi", "-i", "color=c=0x101830:s=320x180:r=2:d=1500", "-c:v", "mpeg4", "-g", "4", process.env.E2E_MOVIE]);
}

/** The same file, but slowly, and able to go on from the middle. */
async function slowServer(file) {
    const body = fs.readFileSync(file), asked = [];
    let rate = 60_000;
    const server = http.createServer(async (req, res) => {
        if (req.url.startsWith("/list")) return res.writeHead(200, { "Content-Type": "application/vnd.apple.mpegurl" }).end("#EXTM3U\n");
        if (req.url.startsWith("/broken")) return res.writeHead(503).end();
        const from = Number(/bytes=(\d+)-/.exec(req.headers.range ?? "")?.[1] ?? 0);
        asked.push(from);
        res.writeHead(req.headers.range ? 206 : 200, { "Content-Type": "video/x-matroska", "Accept-Ranges": "bytes", "Content-Length": body.length - from, ...(req.headers.range ? { "Content-Range": `bytes ${from}-${body.length - 1}/${body.length}` } : {}) });
        for (let i = from; i < body.length && !res.destroyed;) {
            const piece = body.subarray(i, i + rate);
            res.write(piece);
            i += piece.length;
            await new Promise((r) => setTimeout(r, 100));
        }
        res.end();
    });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    return { base: `http://127.0.0.1:${server.address().port}`, asked, body, faster: () => { rate = 1 << 20; }, close: () => server.close() };
}

onStremioWeb(__filename, "player", async ({ win, js, go, shot, step, until, sleep, startWith, board, language, installAddon }) => {
    const { app, dialog, shell } = require("electron");
    const opened = [], shown = [];
    shell.openExternal = async (url) => { opened.push(url); };
    shell.showItemInFolder = (file) => { shown.push(file); };
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "downloads-e2e-"));
    app.setPath("downloads", folder);
    const { mpvPlayerController: player } = require(path.join(root, "dist/controllers/mpvPlayerController.js"));
    const { mpv } = player;
    mpv.property("ao", "null");
    const media = await serveMedia(), slow = await slowServer(process.env.E2E_MEDIA_FILE);
    const enc = encodeURIComponent;
    const address = (url, type = "movie", id = "tt10000010", video = id) => `#/player/${enc(zlib.deflateSync(JSON.stringify({ url, name: "Test" })).toString("base64"))}/${enc("https://addon.example/manifest.json")}/${enc("https://v3-cinemeta.strem.io/manifest.json")}/${type}/${id}/${enc(video)}`;
    const time = () => Number(mpv.getRawProperty("time-pos"));
    const play = async (hash) => { await go("#/"); await sleep(700); await go(hash); await until(() => time() > 0.3, "playing", 40_000); await sleep(1500); };
    const NAMES = { options: "options-menu-container-", subtitles: "subtitles-menu-container-", audio: "audio-menu-" };
    const isOpen = (name) => js(`!!document.querySelector('[class*="${NAMES[name]}"]')`);
    /** Stremio's buttons have no names: each one is tried from the end. */
    const open = async (name) => {
        await js(`document.querySelector('[class*="player-container-"]').dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: 400, clientY: 300 })); 0`);
        for (let n = 1; n < 9 && !await isOpen(name); n++) {
            await js(`(() => { const b = [...document.querySelectorAll('[class*="control-bar-buttons-menu-container"] [class*="control-bar-button-"]:not([title]):not(.disabled)')].at(-${n}); for (const t of ["mousedown", "mouseup", "click"]) b?.dispatchEvent(new MouseEvent(t, { bubbles: true })); })()`);
            await sleep(400);
        }
        assert.ok(await isOpen(name), name);
        await sleep(500);
    };
    const text = (where) => js(`document.querySelector(${JSON.stringify(where)})?.innerText ?? ""`);
    const press = (where, label) => js(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(where)} + " :is(button, [role=button])")].find((b) => b.textContent.trim() === ${JSON.stringify(label)}); if (!b) return false; b.focus(); b.click(); return true; })()`);
    const pick = (where, value) => js(`(() => { const s = document.querySelector(${JSON.stringify(where)}); s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event("change", { bubbles: true })); })()`);
    const setting = (key) => js(`JSON.parse(localStorage.getItem("profile"))?.settings?.${key}`);
    const files = (dir = folder) => fs.readdirSync(dir, { recursive: true }).filter((f) => /\.(mkv|part)$/.test(f));

    await startWith({ voidWelcome: "1", currentTheme: "void:void-dark", voidDownloadFolder: null });
    await board();
    await language("pt-BR");
    await js(`Promise.resolve(window.__permanentCore.getState("ctx")).then((c) => window.__permanentCore.dispatch({ action: "Ctx", args: { action: "UpdateSettings", args: { ...c.profile.settings, streamingServerUrl: ${JSON.stringify(media.serverUrl)}, subtitlesLanguage: "por" } } })).then(() => 0)`);
    await sleep(1500);

    await step("subtitles: style, font and bold change while the video plays, and stay", async () => {
        await play(address(media.mediaUrl));
        await open("subtitles");
        assert.match(await text(".void-pm-subs"), /Fonte[\s\S]*Negrito/);
        await js(`document.querySelector('.void-pm-subs [data-preset="yellow"]').click(); 0`);
        await until(() => mpv.getRawProperty("sub-color") === "#FFFFE27A", "color");
        await js(`document.querySelector("#voidPlayerBold").click(); 0`);
        await until(() => [true, 1, "yes"].includes(mpv.getRawProperty("sub-bold")), "bold");
        await pick(".void-pm-subs select", "Open Sans");
        await until(() => mpv.getRawProperty("sub-font") === "Open Sans", "font");
        await until(async () => (await setting("subtitlesBold")) === true && /FFE27A/i.test(await setting("subtitlesTextColor")), "saved");
        assert.match(await text("#stremio-enhanced-subsync-menu-btn"), /Sincronizar/);
        // Nothing of the menu is cut
        assert.ok(await js(`(() => { const l = document.querySelector('[class*="subtitles-menu-container-"] [class*="settings-list-"]'); return l.scrollHeight <= l.clientHeight + 2; })()`), "all the options of Stremio in sight");
        await shot("subtitles");
        await js(`document.querySelector('.void-pm-subs [data-preset="box"]').click(); 0`);
        await until(() => /^#B3000000$/i.test(String(mpv.getRawProperty("sub-back-color"))), "box");
        await js(`document.querySelector('.void-pm-subs [data-preset="plain"]').click(); document.querySelector("#voidPlayerBold").click(); 0`);
        // Two clicks at once do not undo each other
        await until(() => mpv.getRawProperty("sub-back-color") === "#00000000" && ["no", false, 0].includes(mpv.getRawProperty("sub-bold")), "back to the default");
        await until(async () => (await setting("subtitlesBold")) === false && /00$/.test(await setting("subtitlesBackgroundColor")), "the default saved");
        await pick(".void-pm-subs select", "");
    });
    await step("the keys of the player do nothing while an option has the focus", async () => {
        await js(`document.querySelector(".void-pm-subs select").focus(); document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true })); 0`);
        await sleep(600);
        assert.ok([false, 0, "no"].includes(mpv.getRawProperty("pause")));
    });
    await step("the length and, under it, the time it ends; a click shows what is left, and the bar never moves", async () => {
        await js(`localStorage.setItem("voidClock", "24"); 0`);
        await play(address(media.mediaUrl));
        const label = () => js(`document.querySelector('[class*="seek-bar-container-"] > :last-child:not(#void-ends) > [class*="label-"], [class*="seek-bar-container-"] > :nth-last-child(2) > [class*="label-"]').textContent`);
        const ends = () => text("#void-ends"), width = () => js(`document.querySelector('[class*="seek-bar-container-"] [class*="slider-container-"]').getBoundingClientRect().width`);
        await until(async () => /^Termina às \d\d:\d\d$/.test(await ends()), "the time it ends");
        const [hour, minute] = (await ends()).match(/\d+/g).map(Number), now = new Date();
        const left = (hour * 60 + minute - now.getHours() * 60 - now.getMinutes() + 1440) % 1440;
        assert.ok(left >= 7 && left <= 9, `with its subtitles the video has 9 minutes: ${await ends()}, and it is ${now}`);
        assert.equal(await label(), "00:09:00");
        const before = await width();
        const click = async (where) => {
            const at = await js(`(() => { document.querySelector('[class*="player-container-"]').dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: 400, clientY: 300 })); const r = document.querySelector('${where}').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()`);
            for (const type of ["mouseMove", "mouseDown", "mouseUp"]) win.webContents.sendInputEvent({ type, ...at, button: "left", clickCount: 1 });
        };
        await shot("ends");
        await click("#void-ends"); // both are the same button
        await until(async () => /^00:08:\d\d-$/.test(await label()), "what is left");
        assert.equal(await width(), before);
        assert.match(await ends(), /^Termina às/);
        await play(address(media.mediaUrl));
        await until(async () => /-$/.test(await label()), "kept for the next video");
        await click('[class*="seek-bar-container-"] > :nth-last-child(2) > [class*="label-"]');
        await until(async () => (await label()) === "00:09:00", "the length again, without Stremio's turn in between");
        assert.equal(await width(), before);
        assert.ok([false, 0, "no"].includes(mpv.getRawProperty("pause")), "the clicks do not pause");
        await js(`localStorage.setItem("voidClock", "12"); 0`);
        await until(async () => /(AM|PM)$/.test(await ends()), "12 hours", 5000);
        await js(`localStorage.removeItem("voidClock"); 0`);
    });
    await step("the delay of the audio, which Stremio only shows when it knows the output", async () => {
        await open("audio");
        const stepper = '[class*="audio-menu-"] [class*="stepper-"]';
        await until(() => js(`!!document.querySelector('${stepper}')`), "option");
        await js(`(() => { const b = [...document.querySelectorAll('${stepper} [class*="button-"]')].at(-1); for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) b.dispatchEvent(new (t.startsWith("p") ? PointerEvent : MouseEvent)(t, { bubbles: true, button: 0, isPrimary: true })); })()`);
        await until(() => Number(mpv.getRawProperty("audio-delay")) > 0.05, "the player", 6000);
        await until(async () => Object.values(await setting("audioDeviceDelays") ?? {}).some((ms) => ms > 0), "saved for this output");
        await shot("delay");
    });
    await step("the picture without its last lines, for the cards that draw them green, goes on in the same shape", async () => {
        const { edgeCrop } = require(path.join(root, "dist/fork/greenEdge.js"));
        const crop = edgeCrop("hevc", "d3d11va", 1280, 720);
        mpv.property("video-crop", crop);
        await until(() => String(mpv.getRawProperty("video-crop")) === crop, "mpv takes it");
        await until(() => Number(mpv.getRawProperty("video-params/crop-h") ?? mpv.getRawProperty("video-target-params/crop-h")) === 716 || Number(mpv.getRawProperty("video-out-params/crop-h")) === 716, "in the picture", 5000);
        const from = time();
        await until(() => time() > from + 0.5, "still playing");
        mpv.property("video-crop", "");
    });
    await step("picture and audio", async () => {
        await open("options");
        await pick(".void-pm-lines select", "21:9");
        await until(() => Math.abs(Number(mpv.getRawProperty("video-aspect-override")) - 21 / 9) < 0.05 || /21:9|2\.3/.test(String(mpv.getRawProperty("video-aspect-override"))), "aspect");
        await js(`document.querySelector("#voidPlayerSmooth").click(); 0`);
        // Only the choice: there is no video card here to do it with
        await until(() => player.getPlayerPrefs().frameInterpolation === true, "interpolation");
        await pick(".void-pm-lines select", "default");
        await js(`document.querySelector("#voidPlayerSmooth").click(); 0`);
        await open("audio");
        assert.match(await text('[class*="audio-menu-"] .void-pm'), /Modo de áudio/);
        await pick('[class*="audio-menu-"] .void-pm select', "night");
        await until(() => /se_audio_mode/.test(JSON.stringify(mpv.getRawProperty("af"))), "night mode");
        await shot("audio");
        await pick('[class*="audio-menu-"] .void-pm select', "off");
    });

    const OPTION = "[data-enhanced-download-option]", PAGE = "#enhanced .enhanced-category[data-category=downloads]";
    await step("a download: progress, pause, and on from where it was", async () => {
        await play(address(`${slow.base}/movie.mkv`));
        await open("options");
        await until(async () => (await text(OPTION)).includes("Baixar para o PC"), "option");
        assert.ok(!(await text('[class*="options-menu-container-"]')).includes("Baixar esse vídeo"), "Stremio's own is not there too");
        slow.asked.length = 0;
        await js(`document.querySelector("${OPTION}").click(); 0`);
        await until(async () => /de .*%\).*\/s · faltam/s.test(await text(".void-dl")), "progress");
        await shot("options");
        assert.equal(await js(`document.querySelectorAll(".void-dl").length`), 1, "only once");
        assert.equal(await js(`document.querySelectorAll(".void-pm").length`), 1);
        assert.ok(await press(".void-dl", "Pausar"));
        await until(async () => (await text(".void-dl")).includes("Pausado"), "paused");
        await sleep(500);
        const [part] = files();
        assert.match(part, /^Abyssal.Abyssal\.mkv\.part$/);
        const size = fs.statSync(path.join(folder, part)).size;
        await sleep(700);
        assert.equal(fs.statSync(path.join(folder, part)).size, size, "it stopped");
        assert.ok(await press(".void-dl", "Continuar"));
        await until(() => slow.asked.at(-1) === size, "asked for the rest only");
        await until(async () => (await text(".void-dl")).includes("Pausar"), "running again");
        await press(".void-dl", "Cancelar");
        await until(async () => (await text(".void-dl")).includes("Cancelar mesmo?"), "asks before it cancels");
        slow.faster();
        await until(async () => (await text(".void-dl")).includes("Baixado"), "finished");
        assert.deepEqual(files().map((f) => path.basename(f)), ["Abyssal.mkv"]);
        assert.ok(fs.readFileSync(path.join(folder, files()[0])).equals(slow.body), "the same file");
        await press(".void-dl", "Abrir a pasta");
        await until(() => /Abyssal\.mkv$/.test(shown[0] ?? ""), "folder");
        assert.deepEqual(opened, [], "nothing went to the browser");
    });
    await step("a playlist is refused with a reason", async () => {
        await play(address(`${slow.base}/movie.mkv?other=1`, "series", "tt20000012", "tt20000012:1:1"));
        const { downloadController } = require(path.join(root, "dist/controllers/downloadController.js"));
        downloadController.enqueueRequests([{ id: "enhanced:list", name: "Lista", relativePath: "x/y", source: { url: `${slow.base}/list` } }]);
        await open("options");
        await until(async () => (await text(OPTION)).includes("Baixar para o PC"), "option");
        await js(`document.querySelector("${OPTION}").click(); 0`);
        await until(async () => (await text(".void-dl")).includes("Baixado"), "episode");
        assert.ok(files().some((f) => /The Cartographers.Season 1.The Cartographers - S01E01\.mkv$/.test(f)), files().join());
        assert.ok(!files().some((f) => /[\\/]y\./.test(f)), "nothing left of the playlist");
    });
    await step("the page of the downloads, from the menu of the account picture, in the language of the app", async () => {
        await go("#/");
        await sleep(900);
        await js(`document.querySelector('[class*="nav-menu-popup-label-"]').dispatchEvent(new MouseEvent("click", { bubbles: true })); 0`);
        await until(() => js(`!!document.querySelector('[data-void-menu] a[href$="downloads"]')`), "menu");
        await js(`document.querySelector('[data-void-menu] a[href$="downloads"]').click(); 0`);
        await until(async () => (await text(PAGE)).includes("S01E01"), "page");
        await sleep(400);
        const now = await text(PAGE);
        assert.match(now, /Lista[\s\S]*Falhou: esta fonte é uma transmissão/);
        assert.match(now, /livres/);
        assert.doesNotMatch(now, /\b(Retry|Remove|Play|Show in Folder|Delete|Downloaded|In Progress|Change|free|of)\b/);
        await shot("downloads");
        await press(PAGE, "Tirar da lista");
        await until(async () => !(await text(PAGE)).includes("Lista"), "off the list");
    });
    await step("an address that is asked for and stopped does not take the picture away", async () => {
        assert.equal(player.rendererReady, true);
        const before = opened.length;
        await js("location.href = 'https://example.com/'; 0").catch(() => {});
        await until(() => opened.length > before, "opening it outside the app");
        assert.deepEqual(opened.splice(before), ["https://example.com/"]);
        assert.equal(await js("location.host"), "web.stremio.com");
        assert.equal(player.rendererReady, true, "the player no longer sends frames");
    });
    await step("watching the file, without the internet", async () => {
        slow.asked.length = 0;
        await js(`[...document.querySelectorAll("${PAGE} .enhanced-download")].find((e) => e.textContent.includes("S01E01")).querySelector("[role=button], button").click(); 0`);
        await until(() => /\/file\//.test(String(mpv.getRawProperty("path"))) && time() > 0.3, "playing from this PC", 40_000);
        assert.equal(slow.asked.length, 0);
        await until(() => js(`document.body.innerText.includes("Assistindo do seu PC")`), "the notice, translated");
        // Only the player goes to the file. What the page asks for is not touched (that is for the HTML5 player)
        await js(`fetch(${JSON.stringify(`${slow.base}/movie.mkv?other=1`)}).then((r) => { r.body.cancel(); return r.url; })`).then((from) => assert.ok(from.startsWith(slow.base), from));
        assert.equal(slow.asked.length, 1);
    });
    await step("another folder, and erasing asks once more", async () => {
        await go("#/settings/enhanced/downloads");
        await until(async () => (await text(PAGE)).includes("Trocar"), "page");
        const other = fs.mkdtempSync(path.join(os.tmpdir(), "other-e2e-"));
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [other] });
        await press(PAGE, "Trocar");
        await until(async () => (await text(PAGE)).includes(path.basename(other)), "other folder");
        await press(PAGE, "Resetar") || await press(PAGE, await js(`[...document.querySelectorAll("${PAGE} [title]")].find((e) => /pasta padrão/.test(e.title)).textContent.trim()`));
        await until(async () => (await text(PAGE)).includes(path.basename(folder)), "default folder");
        const before = files().length;
        await press(PAGE, "Apagar");
        await sleep(300);
        assert.equal(files().length, before, "not yet");
        await press(PAGE, "Apagar mesmo?");
        await until(() => files().length === before - 1, "erased");
    });
    await step("a source in the page of a title, without playing it", async () => {
        await go("#/");
        await sleep(700);
        await installAddon(`${slow.base}/other.mkv`);
        await go("#/detail/movie/tt10000013/tt10000013");
        await until(() => js(`[...document.querySelectorAll('[class*="stream-"]')].some((e) => e.textContent.includes("Uma fonte de teste"))`), "source");
        await js(`[...document.querySelectorAll('[class*="description-"]')].find((e) => e.textContent === "Uma fonte de teste").dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, button: 2, clientX: 900, clientY: 300 })); 0`);
        await until(async () => (await text(OPTION)).includes("Baixar para o PC"), "menu of the source");
        await shot("source");
        await js(`document.querySelector("${OPTION}").click(); 0`);
        await until(() => files().some((f) => /Salt and Rust\.mkv$/.test(f)), "file");
        await until(() => js(`document.querySelector(".enhanced-download-mark")?.title === "Baixado"`), "mark in the list");
        await shot("mark");
        assert.deepEqual(opened, []);
    });
    await step("when the credits of a movie begin, whether there is a scene after them", async () => {
        await go("#/settings/enhanced/integrations");
        await until(() => js(`!!document.querySelector("#voidDetails-key")`), "settings");
        await js(`(() => { document.querySelector("#voidDetails-key").value = "0123456789abcdef0123456789abcdef"; document.querySelector("#voidDetails-save").click(); })()`);
        await until(() => js(`!!document.querySelector("#voidDetails-remove")`), "the key");
        const movie = await slowServer(process.env.E2E_MOVIE), notice = () => text("#void-credits-notice");
        movie.faster();
        await play(address(`${movie.base}/film.mkv`));
        mpv.property("time-pos", 1190);
        await until(() => time() > 1190, "near the end");
        await sleep(1500);
        assert.equal(await notice(), "", "not before");
        await until(async () => (await notice()) === "Fique: tem uma cena depois dos créditos (0:23:00)", "the notice", 15_000);
        assert.ok(time() >= 1199 && time() < 1206, `at the moment: ${time()}`);
        // On the bar: 1200 and 1380 of 1500 seconds
        const marks = await js(`[...document.querySelectorAll("#void-marks > div")].map((e) => Math.round(parseFloat(e.style.left)))`);
        assert.deepEqual(marks, [80, 92]);
        await js(`(() => { const p = document.querySelector('[class*="player-container-"]'), r = document.querySelector('[class*="seek-bar-container-"] [class*="slider-container-"]').getBoundingClientRect(); p.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: 400, clientY: 300 })); window.__at = { x: Math.round(r.left + r.width * 0.95), y: Math.round(r.top + r.height / 2) }; })()`);
        win.webContents.sendInputEvent({ type: "mouseMove", ...await js("window.__at") });
        await until(() => js(`document.body.innerText.includes("Cena extra")`), "the name of the mark, over the bar", 6000);
        assert.ok(await js(`[...document.querySelectorAll('[class*="seek-tooltip-"]')].every((e) => getComputedStyle(e).visibility === "hidden")`), "nothing over it");
        await shot("credits");
        await until(async () => (await notice()) === "", "gone by itself", 15_000);
        mpv.property("time-pos", 1190);
        await sleep(3000);
        mpv.property("time-pos", 1210);
        await sleep(2500);
        assert.equal(await notice(), "", "only once");
        movie.close();
    });
    slow.close();
    media.server.close();
}, { mpv: true });
