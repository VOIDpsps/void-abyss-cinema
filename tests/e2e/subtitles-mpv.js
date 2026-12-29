// SPDX-License-Identifier: GPL-3.0-only
// Draws a subtitle with the real mpv of the app and looks at the picture: the background must be
// there and the font must be the chosen one. Runs in the Windows build too, with the mpv we ship.
//
//   npm run dist && npm run test:e2e:subtitles
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const root = path.resolve(__dirname, "../..");

if (!process.versions.electron) {
    const env = { ...process.env, SUBS_RESULT: path.join(fs.mkdtempSync(path.join(os.tmpdir(), "subs-result-")), "result") };
    delete env.ELECTRON_RUN_AS_NODE;
    require("node:child_process").spawnSync(require("electron"), [__filename, ...(process.platform === "linux" ? ["--no-sandbox"] : [])], { stdio: "inherit", env, timeout: 120_000 });
    process.exit(fs.existsSync(env.SUBS_RESULT) ? 0 : 1);
}

if (process.platform === "win32") process.env.ELECTRON_LIBMPV_PATH ??= path.join(root, "resources", "libmpv", `win-${process.arch}`, "libmpv-2.dll");
const { app, nativeImage } = require("electron");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "subs-"));
app.commandLine.appendSwitch("user-data-dir", dir);
app.setPath("userData", dir);
process.argv.push("--no-stremio-server");
const shots = path.join(__dirname, "screenshots");
fs.mkdirSync(shots, { recursive: true });

app.whenReady().then(async () => {
    const { mpvPlayerController: player } = require(path.join(root, "dist/controllers/mpvPlayerController.js"));
    for (let i = 0; i < 300 && !player.isAvailable(); i++) await sleep(100);
    assert.ok(player.isAvailable(), "the embedded mpv did not load");
    const { mpv } = player;
    console.log(`[subs] mpv ${mpv.getRawProperty("mpv-version")}, sub-border-style ${(() => { try { return mpv.getRawProperty("sub-border-style"); } catch { return "-"; } })()}, fonts ${mpv.getRawProperty("sub-fonts-dir")}`);
    const srt = path.join(dir, "s.srt");
    fs.writeFileSync(srt, "1\n00:00:00,000 --> 00:01:00,000\nWiress said the Arena is\na machine.\n");
    const set = (name, value) => player.applyMpvProperty(name, value, true); // as Stremio does
    // Without a graphics card the player changes to software drawing by itself, some frames into the
    // video, and a paused one has no picture until it moves again. So it starts that way
    player.triggerSoftwareFallback("test");
    await sleep(500);
    set("pause", true);
    mpv.command("loadfile", "av://lavfi:color=c=0x808080:s=1280x720:r=5:d=60");
    await sleep(2500);
    mpv.command("sub-add", srt, "select");

    async function draw(name, { back, font = null, color = "#FFFFFFFF", border = "#00000000" }) {
        set("sub-ass-override", "strip");
        set("sub-color", color);
        set("sub-border-color", border);
        set("sub-back-color", back);
        player.subFont = font;
        player.applySubFont(true);
        await sleep(400);
        const file = path.join(shots, `subs-${name}.png`);
        fs.rmSync(file, { force: true });
        mpv.command("screenshot-to-file", file, "subtitles");
        for (let i = 0; i < 40 && !fs.existsSync(file); i++) await sleep(100);
        await sleep(300);
        const img = nativeImage.createFromBuffer(fs.readFileSync(file));
        const { width, height } = img.getSize();
        const px = img.toBitmap();
        let dark = 0, light = 0, hash = 0;
        for (let i = 0; i < px.length; i += 4) {
            if (px[i] < 100) dark++;
            if (px[i] > 200) { light++; hash = (hash * 31 + i) | 0; }
        }
        console.log(`[subs] ${name}: ${width}x${height} dark ${dark} light ${light}`);
        return { dark, light, hash };
    }
    const none = await draw("none", { back: "#00000000" });
    const soft = await draw("soft", { back: "#66000000" });
    const outline = await draw("outline", { back: "#00000000", border: "#FF000000" });
    const again = await draw("none-again", { back: "#00000000" });
    assert.ok(none.light > 1000, "no text");
    assert.ok(none.dark < 50, "background without being asked for");
    assert.ok(soft.dark > 20_000, `no background: ${soft.dark}`);
    assert.ok(outline.dark > 500 && outline.dark < 20_000, "the outline is only an outline");
    assert.equal(again.dark, none.dark, "the background stays after being turned off");

    // What happened before: only the color. Up to mpv 0.37 it was enough, so this only informs
    const { subtitleBox } = player;
    player.subtitleBox = null;
    await draw("color-only", { back: "#66000000" });
    player.subtitleBox = subtitleBox;

    const missing = await draw("font-missing", { back: "#66000000", font: "No Such Font 123" });
    for (const font of ["Roboto", "Open Sans"]) {
        const got = await draw(`font-${font.replace(" ", "-")}`, { back: "#66000000", font });
        assert.notEqual(got.hash, missing.hash, `${font} was replaced by another font`);
    }
    console.log("[subs] PASS");
}).then(() => fs.writeFileSync(process.env.SUBS_RESULT, "ok"), (e) => console.error("[subs] FAIL", e)).finally(() => app.exit(0));
require(path.join(root, "dist/main.js"));
