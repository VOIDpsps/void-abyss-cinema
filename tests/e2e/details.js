// SPDX-License-Identifier: GPL-3.0-only
// Cast, synopsis and similar titles on the real Stremio interface, with a made-up TMDB:
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run test:e2e:details
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { onStremioWeb } = require("./stremio-web");
const KEY = "0123456789abcdef0123456789abcdef";

onStremioWeb(__filename, "details", async ({ js, go, shot, step, until, sleep, startWith, board, language }) => {
    const has = (sel) => js(`!!document.querySelector(${JSON.stringify(sel)})`);
    const type = (key) => js(`(() => { const i = document.querySelector("#voidDetails-key"); i.value = ${JSON.stringify(key)}; document.querySelector("#voidDetails-save").click(); })()`);
    const status = () => js(`document.querySelector("#voidDetails-status")?.textContent`);
    const start = async (extra = {}) => { await startWith({ voidWelcome: "1", currentTheme: "void:void-dark", ...extra }); await board(); await language("pt-BR"); };

    await step("without a key nothing changes", async () => {
        await start();
        await go("#/detail/movie/tt10000010");
        await until(() => has('[class*="hero-"] > [class*="description-"]'), "details");
        await sleep(1500);
        assert.equal(await has("#voidDetails"), false);
        assert.equal(await has("[data-void-overview]"), false);
        assert.ok(await js(`document.querySelector('[class*="hero-"] > [class*="description-"]').getBoundingClientRect().top > innerHeight * .6`), "Stremio's own place");
    });
    await step("the key: refused, accepted, and never back on the page", async () => {
        await go("#/settings/enhanced/integrations");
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
        assert.match(await js(`getComputedStyle(document.querySelector('[class*="facts-"]'), "::after").content`), /Cena pós-créditos/);
        await shot("movie");
        const seen = await js(`(() => { const box = (s) => document.querySelector(s).getBoundingClientRect(); return { logo: box('[class*="hero-"] > [class*="logo-"]').bottom, text: box('[class*="hero-"] > [class*="description-"]').top, block: box("#voidDetails").top, person: box("#voidDetails .cast a").bottom, similar: box("#voidDetails .similar").top, height: innerHeight }; })()`);
        assert.ok(seen.text > seen.logo && seen.text < seen.logo + 160, `right under the title: ${JSON.stringify(seen)}`);
        assert.ok(seen.person < seen.height && seen.similar < seen.height, `cast and similar in sight without scrolling: ${JSON.stringify(seen)}`);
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
        assert.equal(await has("[data-void-scenes]"), false, "only movies");
        await go("#/detail/series/tt20000012/tt20000012:1:1");
        await until(() => has('[class*="hero-"] > h1'), "episode");
        await until(() => has("#voidDetails .cast a"), "cast of the episode");
        await shot("episode");
        assert.ok(await js(`document.querySelector("#voidDetails .cast a").getBoundingClientRect().bottom < innerHeight`), "cast in sight on the page of an episode");
        assert.equal(await has("[data-void-overview]"), false, "the episode keeps its own synopsis");
        await go("#/");
        await sleep(600);
        assert.equal(await has("#voidDetails"), false);
    });
    await step("turned off, and the key removed", async () => {
        await go("#/settings/enhanced/integrations");
        await until(() => has("#voidDetails-on"), "settings");
        await js(`document.querySelector("#voidDetails-on").click()`);
        await go("#/detail/movie/tt10000010");
        await sleep(1500);
        assert.equal(await has("#voidDetails"), false);
        assert.equal(await has("html[data-void-details]"), false);
        await go("#/settings/enhanced/integrations");
        await until(() => has("#voidDetails-remove"), "settings");
        await js(`document.querySelector("#voidDetails-remove").click()`);
        await until(() => has("#voidDetails-key"), "removed");
    });
});
