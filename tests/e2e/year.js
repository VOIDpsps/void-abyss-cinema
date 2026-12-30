// SPDX-License-Identifier: GPL-3.0-only
// The year in review and the notices of new episodes, on the real Stremio interface:
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run test:e2e:year
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { onStremioWeb } = require("./stremio-web");

onStremioWeb(__filename, "year", async ({ win, js, go, shot, step, until, sleep, startWith, board, language, libraryItem }) => {
    const { clipboard, dialog, Notification } = require("electron");
    const items = Object.fromEntries([libraryItem(0, "movie", "", 104, 118), libraryItem(1, "series", "1:3", 940, 52), libraryItem(2, "series", "1:1", 2310, 52), libraryItem(3, "movie", "", 95, 116), libraryItem(4, "series", "1:1", 610, 49), libraryItem(5, "series", "3:10", 370, 52)]);
    const lib = { library: JSON.stringify({ uid: null, items: {} }), library_recent: JSON.stringify({ uid: null, items }) };
    const text = () => js(`document.querySelector("#voidRecapWindow")?.innerText ?? ""`);
    const press = (n) => js(`document.querySelectorAll("#voidRecapWindow footer button")[${n}].click(); 0`);

    await startWith({ ...lib, voidWelcome: "1", voidRecap: null, currentTheme: "void:void-dark" });
    await board();
    await language("pt-BR");
    await step("it opens from the menu of the account picture", async () => {
        await js(`document.querySelector('[class*="nav-menu-popup-label"], [class*="menu-button-container"], [class*="nav-menu-label"]')?.click(); 0`);
        await until(() => js(`!!document.querySelector("[data-void-menu] [role=button]")`), "menu");
        await js(`document.querySelector("[data-void-menu] [role=button]").click(); 0`);
        await until(async () => (await text()).includes("horas assistidas"), "window");
        const now = await text();
        assert.match(now, /74\s*horas assistidas/);
        assert.match(now, /2 filmes, 4 séries/);
        assert.match(now, /Número aproximado/);
        await until(async () => !await js(`!!document.querySelector("[data-void-menu]")`), "menu closed");
        await until(async () => (await text()).includes("Gêneros favoritos: Drama, Mistério"), "genres");
        await shot("window");
    });
    await step("the picture is copied and saved", async () => {
        await press(1);
        await until(async () => (await text()).includes("Imagem copiada"), "copied");
        assert.ok((await clipboard.read()).some((i) => i.types.includes("image/png")));
        const file = path.join(process.env.APPDATA, "year");
        dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
        await press(2);
        await until(async () => (await text()).includes("Imagem salva"), "saved");
        const png = fs.readFileSync(`${file}.png`);
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1350]);
        fs.writeFileSync(path.join(__dirname, "screenshots", "year-picture.png"), png);
        await press(0);
        await until(async () => !await js(`!!document.querySelector("#voidRecapWindow")`), "window closed"); // a moment after the click
    });
    await step("a new episode is told once, and clicking opens the series", async () => {
        const shown = [];
        Notification.prototype.show = function () { shown.push(this); };
        Notification.isSupported = () => true; // there is no desktop where the tests run
        await go("#/settings/enhanced/general");
        await until(() => js(`!!document.querySelector("#voidEpisodes")`), "option");
        await js(`document.querySelector("#voidEpisodes").click(); 0`);
        await until(() => js(`!!localStorage.getItem("voidEpisodesTold")`), "first look", 40_000);
        assert.equal(shown.length, 0, "what was already there is not news");
        const told = JSON.parse(await js(`localStorage.getItem("voidEpisodesTold")`));
        console.log(`[year] Stremio's list: ${JSON.stringify(told)}`);
        assert.ok(told.videos.includes("tt20000012:1:2"));
        // As if the last one was not there before
        await js(`localStorage.setItem("voidEpisodesTold", ${JSON.stringify(JSON.stringify({ ...told, videos: told.videos.filter((v) => v !== "tt20000012:1:2") }))}); document.querySelector("#voidEpisodes").click(); document.querySelector("#voidEpisodes").click(); 0`);
        await until(() => shown.length === 1, "notification", 40_000);
        assert.deepEqual([shown[0].title, shown[0].body], ["The Cartographers", "O episódio S1 E2 já saiu."]);
        shown[0].emit("click");
        await until(async () => (await js("location.hash")).startsWith("#/detail/series/tt20000012"), "series");
        await sleep(500);
        assert.ok(win.isVisible());
    });
});
