// SPDX-License-Identifier: GPL-3.0-only
// The app's own themes on the real Stremio interface (see stremio-web.js):
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run test:e2e:themes
//
// Checks that choosing, reloading and leaving a theme works; saves pictures in tests/e2e/screenshots.
const assert = require("node:assert/strict");
const { onStremioWeb } = require("./stremio-web");

onStremioWeb(__filename, "theme", async ({ win, js, go, shot, step, reload, until, sleep, startWith, board }) => {
    const player = `#/player/${encodeURIComponent(require("node:zlib").deflateSync(JSON.stringify({ url: "https://web.stremio.com/v.webm" })).toString("base64"))}`;
    const accent = () => js(`getComputedStyle(document.documentElement).getPropertyValue("--accent-background-color")`);
    const scheme = () => js(`document.documentElement.dataset.colorScheme`);

    await startWith({ voidWelcome: "1", voidLook: null });
    await board();
    const before = [await accent(), await scheme()];
    await shot("default-board");

    await go("#/settings/enhanced/themes");
    await until(() => js(`document.querySelectorAll("#voidThemes .void-grid button").length === 18`), "16 themes and the two of the person");
    const ids = await js(`[...document.querySelectorAll("#voidThemes .void-grid button")].map((b) => b.dataset.void)`);
    for (const id of ids) {
        const name = id.slice(5);
        await step(id, async () => {
            await go("#/settings/enhanced/themes");
            await until(() => js(`document.querySelectorAll("#voidThemes .void-grid button").length === 18`), "themes page");
            await js(`document.querySelector('[data-void="${id}"]').click(); 0`);
            await until(async () => (await js(`localStorage.getItem("currentTheme")`)) === id, "theme saved");
            assert.equal(await js(`document.querySelectorAll('#voidThemes .void-grid [aria-pressed="true"]').length`), 1);
            assert.equal(await scheme(), id.endsWith("light") ? "light" : "dark");
            assert.match(await accent(), /oklch/);
            await shot(`${name}-settings`);
            if (/void|pink/.test(name)) {
                for (const page of ["general", "player"]) {
                    await go(`#/settings/enhanced/${page}`);
                    await shot(`${name}-${page}`);
                }
            }
            await go("#/");
            await until(() => js(`document.querySelectorAll('[class*="meta-item"]').length > 5`), "board");
            await shot(`${name}-board`);
            if (/void|pink|sky-light/.test(name)) {
                await go("#/detail/movie/tt10000010/tt10000010");
                await until(() => js(`location.hash.includes("/detail/") && document.querySelector("#app").innerText.includes("118 min")`), "details");
                await shot(`${name}-details`);
                await go(player);
                await until(() => js(`!!document.querySelector('[class*="control-bar"]')`), "player");
                await shot(`${name}-player`);
            }
        });
    }
    await step("a color of the person, picked while a light theme is on, and kept in the dark one", async () => {
        await go("#/settings/enhanced/themes");
        await until(() => js(`!!document.querySelector("#voidOwnColor")`), "picker");
        await js(`document.querySelector('[data-void="void:sky-light"]').click(); 0`);
        await js(`(() => { const i = document.querySelector("#voidOwnColor"); i.value = "#c81e5a"; i.dispatchEvent(new Event("input", { bubbles: true })); })()`);
        await until(async () => /^void:own-\d+-100-light$/.test(await js(`localStorage.getItem("currentTheme")`)), "light version");
        assert.equal(await js(`document.querySelector("#voidOwnColor").isConnected && document.querySelectorAll('#voidThemes .void-grid [aria-pressed="true"]').length`), 1);
        await js(`document.querySelector("#voidOwnColor").scrollIntoView({ block: "center" })`);
        await shot("own-light-settings");
        await js(`document.querySelector('[data-void^="void:own-"][data-void$="-dark"]').click(); 0`);
        await until(async () => (await scheme()) === "dark", "dark version");
        await shot("own-dark-settings");
        await go("#/");
        await shot("own-dark-board");
        ids.push(await js(`localStorage.getItem("currentTheme")`));
    });
    await step("the theme is still there after a restart", async () => {
        await reload();
        await until(async () => /oklch/.test(await accent()), "theme after reload");
        await until(async () => (await scheme()) === (ids.at(-1).endsWith("light") ? "light" : "dark"), "scheme after reload");
        await sleep(1500); // Stremio applies its own theme late: ours must stay
        assert.equal(await scheme(), ids.at(-1).endsWith("light") ? "light" : "dark");
        assert.equal(await js(`document.documentElement.hasAttribute("data-seasonal")`), false);
    });
    await step("going back to the default leaves nothing behind", async () => {
        win.webContents.send("fork:default-theme");
        await until(async () => (await js(`localStorage.getItem("currentTheme")`)) === "Default", "default");
        assert.deepEqual([await accent(), await scheme()], before);
    });
});
