// SPDX-License-Identifier: GPL-3.0-only
// Runs the self-test as a person does, and then again with defects put in on purpose: it has to notice each one.
// The defects are only here, over the app in memory. They are in no file that is distributed.
//
//   npm run dist && npm run test:e2e:self-test [-- <case>...]
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const root = path.resolve(__dirname, "../..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CASES = ["normal", "stop", "closed", "killed", "wrong-colors", "wrong-frame", "frozen", "lost-frames", "late-start", "gave-up", "no-frames", "other-video", "changed-video", "busy", "link"];

if (!process.versions.electron) {
    const asked = process.argv.slice(2).filter((a) => !a.startsWith("-")), list = asked.length ? asked : CASES;
    let failed = 0;
    for (const name of list) {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "self-test-e2e-"));
        const env = { ...process.env, SELF_TEST_CASE: name, SELF_TEST_DIR: dir };
        delete env.ELECTRON_RUN_AS_NODE;
        const args = [__filename, `--user-data-dir=${dir}`, "--self-test", ...(name === "link" ? ["stremio://detail/movie/tt1", "--no-stremio-server"] : []), ...(process.platform === "linux" ? ["--no-sandbox"] : [])];
        const { status, signal } = require("node:child_process").spawnSync(require("electron"), args, { stdio: "inherit", env, timeout: 300_000 });
        let ok = fs.existsSync(path.join(dir, "ok"));
        const reports = path.join(dir, "self-test", "reports");
        // The app is gone in these: what counts is what it left behind
        if (name === "closed" || name === "killed") {
            const [file] = fs.existsSync(reports) ? fs.readdirSync(reports).filter((f) => f.endsWith(".json")) : [];
            ok = Boolean(file) && (name === "killed" || (status === 0 && !signal)) && ((r) => r.verdict === "interrupted" && (name === "killed" || (r.finishedAt && r.environment && r.results[0].state === "approved")))(JSON.parse(fs.readFileSync(path.join(reports, file), "utf8")));
        } else if (name === "changed-video") ok = status === 1 && !fs.existsSync(reports);
        if (name === "closed" && !ok) console.error(`[self-test] closed: status ${status}, signal ${signal}`);
        if (ok && ["closed", "killed", "changed-video"].includes(name)) console.log(`[self-test] PASS ${name}`);
        if (!ok) { failed++; console.error(`[self-test] FAIL ${name}`); }
        // Something of an app that was killed may still be writing there
        try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch (err) { console.log(`[self-test] left behind: ${err.code}`); }
    }
    process.exit(failed ? 1 : 0);
}

if (process.platform === "win32") process.env.ELECTRON_LIBMPV_PATH ??= path.join(root, "resources", "libmpv", `win-${process.arch}`, "libmpv-2.dll");
const { app, BrowserWindow, ipcMain, session } = require("electron");
const { SELF_TEST_CASE: name, SELF_TEST_DIR: dir } = process.env;
const reports = path.join(dir, "self-test", "reports");
app.setPath("userData", dir);
// What belongs to the person, to see that it is left alone
const theirs = { "player-settings.json": '{"shaderPreset":"off","audioMode":"night"}', "window-state.json": '{"x":1}', "mpv.conf": "vf=hflip\n" };
for (const [file, text] of Object.entries(theirs)) fs.writeFileSync(path.join(dir, file), text);

async function until(fn, label, ms = 60_000) {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) { const v = await Promise.resolve().then(fn).catch(() => null); if (v) return v; }
    throw new Error(`Timed out waiting for ${label}`);
}
const latest = () => { const f = fs.readdirSync(reports).filter((n) => n.endsWith(".json")).sort().at(-1); return JSON.parse(fs.readFileSync(path.join(reports, f), "utf8")); };
const state = (report, check, video = "h264-1080p60") => report.results.find((r) => r.video === video && r.check === check).state;

/** The defects. Each changes the real player before it runs. */
const everyFrame = (player, keep) => { const real = player.handleMpvFrame.bind(player); let n = 0; player.handleMpvFrame = (frame) => (keep(n++) ? real(frame) : player.mpv.releaseFrame(frame.slotId, frame.generation)); };
const atCommand = (player, change) => { const real = player.mpv.command.bind(player.mpv); player.mpv.command = (...args) => real(...change(args)); };
/** Without a card nothing about speed is a failure, so these say that there is one. */
const withCard = (player) => { const real = player.getBackendInfo.bind(player); player.getBackendInfo = () => ({ ...real(), sharedTexture: true, adapterVendorId: 0x1002 }); BrowserWindow.getAllWindows()[0].isFocused = () => true; };
const DEFECTS = {
    "wrong-colors": { put: (_player, page) => page("document.getElementById('stremio-mpv-canvas').style.filter = 'saturate(0.8)'; 0"), failed: ["window"], approved: ["plays", "picture"] },
    "wrong-frame": { put: (player) => atCommand(player, (args) => (args[0] === "seek" ? ["seek", String(Number(args[1]) + 0.1), args[2]] : args)), failed: ["picture", "window"], approved: ["plays"] },
    // The page keeps the old picture: mpv is right and only the window shows it
    frozen: { put: (player) => { withCard(player); everyFrame(player, (n) => n < 60); }, failed: ["window", "smooth"], approved: ["plays", "picture"] },
    "lost-frames": { put: (player) => { withCard(player); everyFrame(player, (n) => n % 10); }, failed: ["smooth"], approved: ["plays", "picture"] },
    // Stands still at the start of what is measured and then goes on, for 2 of the 5 seconds
    "late-start": { put: (player) => { withCard(player); let first = 0; const real = player.handleMpvFrame.bind(player); player.handleMpvFrame = (frame) => { first ||= Date.now(); const t = Date.now() - first; return t > 1000 && t < 4000 ? player.mpv.releaseFrame(frame.slotId, frame.generation) : real(frame); }; }, failed: ["smooth"], approved: ["plays", "picture", "window"] },
    // The card stops working in the middle, and the player goes on with the processor
    "gave-up": { put: (player) => { withCard(player); setTimeout(() => player.triggerSoftwareFallback("test"), 3000); }, failed: ["smooth"], approved: ["plays", "picture", "window"] },
    // Not a defect: the window is still busy with a frame when the last one comes, as on a slow PC. It has to get there
    busy: { put: (player) => { const real = player.mpv.command.bind(player.mpv); player.mpv.command = (...args) => {
        if (args[0] === "seek") { player.softwareFrameInFlight = true; player.inFlightSharedTransfers += 2; setTimeout(() => { player.inFlightSharedTransfers -= 2; player.clearSoftwareFrameInFlight(); }, 1000); }
        return real(...args);
    }; }, failed: [], approved: ["plays", "picture", "window"] },
    "no-frames": { put: (player) => everyFrame(player, () => false), failed: ["plays"], approved: [] },
    "other-video": { put: (player) => atCommand(player, (args) => (args[0] === "loadfile" ? ["loadfile", args[1].replace(/h264.*/, "vp9-1080p60.webm")] : args)), failed: ["plays"], approved: [] },
};

if (name === "changed-video") {
    const real = fs.readFileSync;
    fs.readFileSync = (file, ...rest) => { const data = real(file, ...rest); return /h264-1080p60\.mp4$/.test(String(file)) ? Buffer.concat([data, Buffer.from([0])]) : data; };
}

app.whenReady().then(async () => {
    if (name === "link") {
        await sleep(4000);
        assert.ok(!fs.existsSync(path.join(dir, "self-test")), "a link opened the self-test");
        // Would throw if the normal app had it
        ipcMain.handle("self-test:start", () => null);
        console.log("[self-test] PASS link");
        return;
    }
    const win = await until(() => BrowserWindow.getAllWindows()[0], "the window");
    const { mpvPlayerController: player } = require(path.join(root, "dist/controllers/mpvPlayerController.js"));
    const page = (code) => win.webContents.executeJavaScript(code, true);
    const press = (id) => page(`document.getElementById(${JSON.stringify(id)}).click()`);
    const done = () => until(() => page("!!document.getElementById('verdict') && !document.querySelector('main').hidden"), "the result", 280_000);
    await until(() => page("!!document.getElementById('quick')"), "the buttons");
    await sleep(1000);
    assert.ok(!fs.existsSync(reports), "something ran without being asked for");
    assert.equal(player.playbackActive, false);

    if (["normal", "complete"].includes(name)) {
        assert.equal(await session.defaultSession.fetch("https://example.com/").then(() => "answered", () => "refused"), "refused", "the network is open");
        assert.equal(await page("typeof require + typeof process + document.scripts.length"), "undefinedundefined0", "the page has Node or scripts");
        // What Stremio's page can ask of the player is not answered here
        await page(`window.__stremioShellBridge.send(JSON.stringify({ type: 6, args: ["mpv-command", ["loadfile", "https://example.com/a.mp4"]] })); 0`);
        await sleep(300);
        assert.equal(player.playbackActive, false, "the page can open an address in the player");
        await press(name === "normal" ? "quick" : "complete");
        await done();
        const report = latest(), videos = name === "normal" ? 2 : 4;
        console.log(fs.readFileSync(path.join(reports, fs.readdirSync(reports).find((f) => f.endsWith(".md"))), "utf8"));
        assert.equal(report.results.length, videos * 6);
        for (const r of report.results) {
            assert.equal(r.rounds.length, name === "normal" ? 1 : 3);
            if (["plays", "picture", "window"].includes(r.check)) assert.equal(r.state, "approved", `${r.video}/${r.check}: ${r.reason}`);
            assert.ok(!["failed", "interrupted"].includes(r.state), `${r.video}/${r.check}: ${r.reason}`);
        }
        assert.ok(["approved", "inconclusive"].includes(report.verdict), report.verdict);
        assert.match(report.app.commit, /^[0-9a-f]{40}$/);
        const text = JSON.stringify(report);
        for (const personal of [os.userInfo().username, os.hostname(), os.homedir(), dir]) if (personal.length > 3) assert.ok(!text.includes(personal), `the report says "${personal}"`);
        await page("location.href = 'https://example.com/'; 0").catch(() => {});
        await sleep(300);
        assert.match(win.webContents.getURL(), /page\.html#\/player$/, "the page went somewhere else");
    } else if (name === "stop") {
        await press("complete");
        await sleep(4000);
        await press("quick"); // a second one at the same time does nothing
        await press("stop");
        await done();
        assert.equal(latest().verdict, "interrupted");
        assert.match(latest().reason, /^Stopped by the person/);
        assert.equal(player.playbackActive, false, "it goes on playing");
        assert.equal(fs.readdirSync(reports).length, 2);
        await press("one"); // and it can start again
        await until(() => fs.readdirSync(reports).length === 4, "the second report");
    } else if (name === "closed" || name === "killed") {
        await press("quick");
        // Open and going on, however slow the PC is, but before the first video ends
        await until(() => Number(player.mpv.getRawProperty("time-pos")) > 2, "the first video");
        if (name === "closed") win.close(); else process.kill(process.pid, "SIGKILL");
        await sleep(8000);
        throw new Error("the app did not end");
    } else {
        const { put, failed, approved } = DEFECTS[name];
        await put(player, page);
        await press("one"); // the first of the list: H.264
        await done();
        const report = latest();
        console.log(`[self-test] ${name}: ${report.results.map((r) => `${r.check} ${r.state} (${r.reason})`).join("; ")}`);
        assert.equal(report.verdict === "failed", failed.length > 0, "the defect was not noticed, or there is one");
        for (const check of failed) assert.equal(state(report, check), "failed", check);
        for (const check of approved) assert.equal(state(report, check), "approved", check);
    }
    for (const [file, text] of Object.entries(theirs)) assert.equal(fs.readFileSync(path.join(dir, file), "utf8"), text, `${file} was changed`);
    console.log(`[self-test] PASS ${name}`);
}).then(() => fs.writeFileSync(path.join(dir, "ok"), ""), (e) => console.error("[self-test]", e)).finally(() => {
    // app.exit() skips what the app does when it closes, and mpv would still be sending events
    try { require(path.join(root, "dist/controllers/mpvPlayerController.js")).mpvPlayerController.destroy(); } catch { /* already */ }
    app.exit(0);
});
require(path.join(root, "dist/main.js"));
