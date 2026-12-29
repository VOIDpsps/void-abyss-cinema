// SPDX-License-Identifier: GPL-3.0-only
// Minimizing pauses the video and coming back resumes it, with Stremio's real player on the real
// embedded mpv (see stremio-web.js). There is no window manager here: the window's events are sent.
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run test:e2e:minimize
const assert = require("node:assert/strict");
const path = require("node:path");
const zlib = require("node:zlib");
const { onStremioWeb } = require("./stremio-web");
const { serveMedia } = require("./media-server");
const root = path.resolve(__dirname, "../..");

onStremioWeb(__filename, "minimize", async ({ win, js, go, shot, step, until, sleep, startWith, board }) => {
    const { mpvPlayerController: player } = require(path.join(root, "dist/controllers/mpvPlayerController.js"));
    const { mpv } = player;
    mpv.property("ao", "null"); // a machine without sound plays too
    const { server, serverUrl, mediaUrl } = await serveMedia(); // ten minutes of silence
    const enc = encodeURIComponent;
    const stream = zlib.deflateSync(JSON.stringify({ url: mediaUrl, name: "Test" })).toString("base64");
    const address = `#/player/${enc(stream)}/${enc("https://addon.example/manifest.json")}/${enc("https://v3-cinemeta.strem.io/manifest.json")}/movie/tt10000010/tt10000010`;
    const paused = () => [true, 1, "yes"].includes(mpv.getRawProperty("pause"));
    const time = () => Number(mpv.getRawProperty("time-pos"));
    const setting = () => js(`JSON.parse(localStorage.getItem("profile"))?.settings?.pauseOnMinimize`);
    const minimize = (on) => { win.isMinimized = () => on; win.emit(on ? "minimize" : "restore"); };
    const play = async () => { await go("#/"); await sleep(500); await go(address); await until(() => time() > 0.5 && !paused(), "playing", 40_000); };

    await step("on by default, once", async () => {
        await startWith({ voidWelcome: "1", currentTheme: "Default", voidPauseDefault: null });
        await board();
        await until(setting, "the default");
        await until(async () => (await js(`localStorage.getItem("voidPauseDefault")`)) === '["guest"]', "remembered");
        // Stremio only plays in the embedded player while a streaming server answers
        await js(`Promise.resolve(window.__permanentCore.getState("ctx")).then((c) => window.__permanentCore.dispatch({ action: "Ctx", args: { action: "UpdateSettings", args: { ...c.profile.settings, streamingServerUrl: ${JSON.stringify(serverUrl)} } } })).then(() => 0)`);
        await sleep(1500);
    });
    await step("minimizing pauses, coming back resumes", async () => {
        await play();
        minimize(true);
        await until(paused, "pause", 5000);
        const at = time();
        await sleep(1500);
        assert.ok(Math.abs(time() - at) < 0.3, "still running");
        minimize(false);
        await until(() => !paused(), "resume", 5000);
        assert.ok(time() >= at - 1);
    });
    await step("a video paused by hand stays paused", async () => {
        mpv.property("pause", true);
        await sleep(500);
        minimize(true); await sleep(600); minimize(false); await sleep(1200);
        assert.ok(paused());
    });
    await step("the option in our settings, and it stays off", async () => {
        await go("#/settings/enhanced/player");
        await until(() => js(`!!document.querySelector("#pauseonminimizeToggle")`), "option");
        assert.equal(await js(`document.querySelector("#pauseonminimizeToggle").getAttribute("aria-checked")`), "true");
        await shot("settings");
        await js(`document.querySelector("#pauseonminimizeToggle").click()`);
        await until(async () => (await setting()) === false, "off");
        await go("#/"); await js("location.reload()"); await sleep(1500);
        await board();
        await sleep(2500);
        assert.equal(await setting(), false);
        await play();
        minimize(true); await sleep(1500);
        assert.ok(!paused());
        minimize(false);
    });
    server.close();
}, { mpv: true });
