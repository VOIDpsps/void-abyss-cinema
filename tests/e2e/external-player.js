// SPDX-License-Identifier: GPL-3.0-only
// Watching in VLC: Stremio must remember where it stopped. A script takes the place of VLC and
// answers like its web interface (see stremio-web.js). Linux and macOS only.
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run test:e2e:external
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const zlib = require("node:zlib");
const { onStremioWeb } = require("./stremio-web");

onStremioWeb(__filename, "external", async ({ js, go, step, until, startWith, board }) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fake-vlc-"));
    const vlc = path.join(dir, "vlc");
    fs.writeFileSync(vlc, `#!${process.env.NODE_FOR_TEST || "/usr/bin/env node"}
require("fs").writeFileSync(${JSON.stringify(path.join(dir, "args"))}, JSON.stringify(process.argv.slice(2)));
require("http").createServer((q, r) => r.end(JSON.stringify({ time: 1500, length: 7080, state: "playing" }))).listen(9090);
setTimeout(() => process.exit(0), 9000);`, { mode: 0o755 });
    const enc = encodeURIComponent;
    const stream = zlib.deflateSync(JSON.stringify({ url: "https://video.example/film.mp4", name: "Test" })).toString("base64");
    const meta = "https://v3-cinemeta.strem.io/manifest.json";
    const address = `#/player/${enc(stream)}/${enc("https://addon.example/manifest.json")}/${enc(meta)}/movie/tt10000010/tt10000010`;
    // A player chosen in an older version is confirmed once, outside the page
    const asked = [];
    require("electron").dialog.showMessageBox = async (...args) => { asked.push(args.at(-1).detail); return { response: 0 }; };
    const saved = () => js(`JSON.parse(localStorage.getItem("library_recent") ?? "{}")?.items?.tt10000010?.state ?? null`);

    await step("closing VLC saves the position in the library", async () => {
        await startWith({ voidWelcome: "1", currentTheme: "Default", externalPlayer: "vlc", externalPlayerVlcPath: vlc, library_recent: null });
        await board();
        await go(address);
        await until(() => fs.existsSync(path.join(dir, "args")), "VLC");
        assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "args"), "utf8"))[0], "https://video.example/film.mp4");
        const state = await until(async () => { const s = await saved(); return s?.timeOffset > 0 && s; }, "position", 30_000);
        assert.equal(state.timeOffset, 1_500_000);
        assert.equal(state.duration, 7_080_000);
    });
    await step("the next time it starts from there", async () => {
        fs.rmSync(path.join(dir, "args"));
        await board();
        await go(address);
        const args = await until(() => fs.existsSync(path.join(dir, "args")) && JSON.parse(fs.readFileSync(path.join(dir, "args"), "utf8")), "VLC");
        assert.ok(args.includes("--start-time=1500"), args.join(" "));
        assert.equal(asked.length, 1);
        assert.ok(asked[0].startsWith(vlc), asked[0]);
    });
});
