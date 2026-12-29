// SPDX-License-Identifier: GPL-3.0-only
// Cast, synopsis and similar titles on the real Stremio interface, with a made-up TMDB:
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run test:e2e:details
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { onStremioWeb } = require("./stremio-web");
const KEY = "0123456789abcdef0123456789abcdef";

onStremioWeb(__filename, "details", async ({ js, go, shot, step, until, sleep, startWith, board }) => {
    const has = (sel) => js(`!!document.querySelector(${JSON.stringify(sel)})`);
    const type = (key) => js(`(() => { const i = document.querySelector("#voidDetails-key"); i.value = ${JSON.stringify(key)}; document.querySelector("#voidDetails-save").click(); })()`);
    const status = () => js(`document.querySelector("#voidDetails-status")?.textContent`);
    const start = async (extra = {}) => { await startWith({ discordCard: JSON.stringify({ language: "pt-BR" }), voidWelcome: "1", currentTheme: "void:void-dark", ...extra }); await board(); };

    await step("without a key nothing changes", async () => {
        await start();
        await go("#/detail/movie/tt10000010");
        await until(() => has('[class*="hero-"] > [class*="description-"]'), "details");
        await sleep(1500);
        assert.equal(await has("#voidDetails"), false);
        assert.equal(await has("[data-void-overview]"), false);
    });
    await step("the key: refused, accepted, and never back on the page", async () => {
        await go("#/settings/enhanced/general");
        await until(() => has("#voidDetails-key"), "settings");
        await type("f".repeat(32));
        await until(async () => (await status())?.includes("não aceitou"), "refused");
        await type(KEY);
        await until(() => has("#voidDetails-remove"), "accepted");
        assert.equal(await js(`document.documentElement.outerHTML.includes(${JSON.stringify(KEY)}) || JSON.stringify(localStorage).includes(${JSON.stringify(KEY)})`), false);
        const file = path.join(process.env.APPDATA, "user", "tmdb-key");
        if (fs.existsSync(file)) assert.ok(!fs.readFileSync(file).includes(KEY));
        await js(`document.querySelector("#voidDetailsPanel").scrollIntoView({ block: "center" })`);
        await shot("settings");
    });
    await step("movie: cast, similar and synopsis", async () => {
        await go("#/detail/movie/tt10000010");
        await until(() => has("#voidDetails .similar a"), "block");
        assert.equal(await js(`document.querySelectorAll("#voidDetails .cast a").length`), 8);
        assert.ok(await js(`document.querySelector("[data-void-overview]").dataset.voidOverview.includes("português")`));
        await shot("movie");
        assert.ok(await js(`(() => { const b = document.querySelector("#voidDetails").getBoundingClientRect(); return b.top > innerHeight * .5; })()`), "it must not push the buttons away");
        await js(`document.querySelector("#voidDetails").scrollIntoView({ block: "end" })`);
        await shot("movie-more");
    });
    await step("a similar title opens, and its own block replaces the first", async () => {
        await js(`document.querySelector("#voidDetails .similar a").click()`);
        await until(async () => (await js("location.hash")).startsWith("#/detail/movie/tt10000013"), "address");
        await until(() => has("#voidDetails .similar a"), "block");
        await sleep(500);
        assert.equal(await js(`document.querySelectorAll("#voidDetails").length`), 1);
    });
    await step("series, and nothing left behind on other pages", async () => {
        await go("#/detail/series/tt20000011");
        await until(async () => (await js(`document.querySelector("#voidDetails .cast small")?.textContent`)) === "Papel 1", "cast");
        await shot("series");
        await go("#/");
        await sleep(600);
        assert.equal(await has("#voidDetails"), false);
    });
    await step("turned off, and the key removed", async () => {
        await go("#/settings/enhanced/general");
        await until(() => has("#voidDetails-on"), "settings");
        await js(`document.querySelector("#voidDetails-on").click()`);
        await go("#/detail/movie/tt10000010");
        await sleep(1500);
        assert.equal(await has("#voidDetails"), false);
        await go("#/settings/enhanced/general");
        await until(() => has("#voidDetails-remove"), "settings");
        await js(`document.querySelector("#voidDetails-remove").click()`);
        await until(() => has("#voidDetails-key"), "removed");
    });
});
