// SPDX-License-Identifier: GPL-3.0-only
// With "transparent window" on, the app draws its own title bar. Its buttons have to be there, and be what a
// click reaches, on every page of Stremio: without them the window cannot be closed with the mouse.
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run test:e2e:title-bar
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { onStremioWeb } = require("./stremio-web");
const { serveMedia } = require("./media-server");
const root = path.resolve(__dirname, "../..");

onStremioWeb(__filename, "title-bar", async ({ win, js, go, shot, step, until, sleep, startWith, board, installAddon }) => {
    const { server, mediaUrl } = await serveMedia();
    /** What a click in the middle of each button reaches. */
    const reached = () => js(`["minimizeApp-btn", "maximizeApp-btn", "closeApp-btn"].map((id) => {
        const button = [...document.querySelectorAll("#" + id)].find((b) => b.offsetParent || b.getClientRects().length);
        if (!button) return id + " is not visible";
        const { x, y, width, height } = button.getBoundingClientRect();
        return document.elementFromPoint(x + width / 2, y + height / 2)?.closest("#" + id) ? "ok" : id + " is covered";
    }).join()`);
    const works = async (where) => {
        await until(async () => (await reached()) === "ok,ok,ok", `the buttons in ${where}`, 5000).catch(async (e) => { await shot("missing"); throw new Error(`${e.message}: ${await reached()}`); });
        await sleep(700); // and they stay
        assert.equal(await reached(), "ok,ok,ok", where);
        assert.equal(await js(`[...document.querySelectorAll(".title-bar")].filter((b) => b.getClientRects().length).length`), 1, `one bar in ${where}`);
    };

    await step("on every page, also after the player and back", async () => {
        await startWith({ voidWelcome: "1", currentTheme: "Default" });
        await board();
        await works("the board");
        await installAddon(mediaUrl);
        // By a click on a source, as people do: with the address changed by hand the bar was never missing
        const play = async () => {
            await until(() => js(`!!document.querySelector('a[href*="#/player"]')`), "a source");
            await js(`document.querySelector('a[href*="#/player"]').click()`);
            await until(() => js(`location.hash.startsWith("#/player") && !!document.querySelector('[class*="player-container"]')`), "the player");
        };
        for (const [where, hash] of [["Discover", "#/discover"], ["the details", "#/detail/movie/tt10000010/tt10000010"], ["the player"], ["the details again", "#/detail/movie/tt10000010/tt10000010"], ["the settings", "#/settings"], ["the board again", "#/"], ["the details, once more", "#/detail/movie/tt10000010/tt10000010"], ["the player, once more"]]) {
            await (hash ? go(hash) : play());
            await sleep(600);
            await works(where);
            if (where === "the player") await shot("player");
        }
    });
    await step("the button closes the window from the player", async () => {
        let asked = 0;
        win.on("close", (event) => { asked++; event.preventDefault(); });
        await js(`[...document.querySelectorAll("#closeApp-btn")].find((b) => b.getClientRects().length).click()`);
        await until(() => asked === 1, "the close", 5000);
    });
    await step("the page can read the files of the themes, and no other file of the computer", async () => {
        const secret = path.join(process.env.APPDATA, "secret.txt");
        const { default: Properties } = require(path.join(root, "dist/core/Properties.js"));
        fs.mkdirSync(Properties.themesPath, { recursive: true });
        const theme = path.join(Properties.themesPath, "e2e test é.theme.css");
        fs.writeFileSync(theme, ":root { --e2e: 1 }"); fs.writeFileSync(secret, "secret");
        const read = (file) => js(`fetch(${JSON.stringify(pathToFileURL(file).href)}).then((r) => r.text()).catch(() => "blocked")`);
        try {
            assert.equal(await read(theme), ":root { --e2e: 1 }");
            assert.equal(await read(secret), "blocked");
            assert.equal(await read(path.join(Properties.themesPath, "..", "player-settings.json")), "blocked");
        } finally { fs.rmSync(theme); }
    });
    server.close();
}, { transparent: true });
