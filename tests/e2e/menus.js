// SPDX-License-Identifier: GPL-3.0-only
// Settings on the real Stremio interface: a single entry for each subject, our options together with
// Stremio's, and nothing of Stremio's out of reach.
//
//   npm run dist && npm run test:e2e:menus
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");

const { onStremioWeb } = require("./stremio-web");

onStremioWeb(__filename, "menus", async ({ step, js, until, sleep, go, shot, startWith, board, language }) => {
    const height = (sel) => js(`document.querySelector(${JSON.stringify(sel)})?.getBoundingClientRect().height ?? -1`);
    const seen = async (sel) => (await height(sel)) > 0;
    const open = async (page, sel) => { await go(`#/settings/${page}`); await until(() => seen(sel), `${page}: ${sel}`); await sleep(400); };
    const update = async (change) => { await js(`core.getState("ctx").then((c) => core.dispatch({ action: "Ctx", args: { action: "UpdateSettings", args: { ...c.profile.settings, ...${JSON.stringify(change)} } } })).then(() => 0)`); await sleep(500); };
    const start = async (extra = {}) => { await startWith({ voidWelcome: "1", currentTheme: "void:void-dark", ...extra }); await board(); };

    await step("the menu: ours first, and each subject once", async () => {
        await start();
        await open("interface", "[data-enhanced-nav] a");
        const links = await js(`[...document.querySelectorAll('[class*="settings-content-"] > nav a')].filter((a) => a.getBoundingClientRect().height && (a.getAttribute("href") ?? "").startsWith("#/settings/")).map((a) => a.getAttribute("href").slice(11))`);
        assert.deepEqual(links.filter((l) => l !== "account").slice(0, 10), ["enhanced/themes", "enhanced/plugins", "enhanced/marketplace", "enhanced/downloads", "player", "integrations", "streaming", "enhanced/controller", "enhanced/general", "enhanced/updates"]);
        assert.equal(new Set(links).size, links.length);
        for (const page of ["interface", "device", "help"]) assert.ok(links.includes(page), page);
        await shot("menu");
    });
    await step("Player: Stremio's options and ours on one page", async () => {
        await open("player", "#videoPlayerSelect");
        for (const sel of ['[data-row="subLang"]', '[data-row="audio"]', "#external-player-dropdown", "#skipSegments", ".void-subs"]) assert.ok(await seen(sel), sel);
        assert.equal(await seen('[data-row="external"]'), false);
        assert.ok(await js(`document.querySelector('[data-row="subLang"]').getBoundingClientRect().top < document.querySelector("#videoPlayerSelect").getBoundingClientRect().top`));
        assert.equal(await js(`[...document.querySelector('[data-enhanced-item="player"]').classList].some((c) => c.startsWith("selected-"))`), true);
        const box = (sel) => js(`(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)]; })()`);
        assert.deepEqual(await box('#enhanced [data-category="player"] .enhanced-option'), await box('section[class*="group-"] [class*="card-"]'));
        await shot("player-top");
        await js(`document.querySelector("#videoPlayerSelect").scrollIntoView({ block: "center" })`);
        await shot("player");
    });
    await step("Integrations and Streaming too", async () => {
        await open("integrations", "#voidDiscordRow");
        for (const sel of ['[data-row="trakt"]', "#discordCard-privacy", "#voidDetails-on"]) assert.ok(await seen(sel), sel);
        assert.equal(await seen("#skipSegments"), false);
        await shot("integrations");
        await open("streaming", '#enhanced [data-category="server"]');
        assert.ok(await seen('[data-row="urls"]'));
        assert.equal(await seen("#voidCacheFolder"), false); // no server where the tests run
        await shot("streaming");
    });
    await step("folder of the cache, with a server that does not offer it", async () => {
        const home = fs.mkdtempSync(path.join(os.tmpdir(), "cache-e2e-"));
        const picked = fs.mkdtempSync(path.join(os.tmpdir(), "cache-e2e-"));
        const values = { appPath: home, cacheRoot: home, serverVersion: "4.21.0", cacheSize: 10737418240 };
        const server = http.createServer((req, res) => {
            let body = "";
            req.on("data", (d) => (body += d)).on("end", () => {
                if (req.method === "POST" && req.url === "/settings") Object.assign(values, JSON.parse(body));
                res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*" });
                res.end(JSON.stringify(req.url === "/settings" ? { options: [], values, baseUrl: "http://127.0.0.1:11470" } : {}));
            });
        });
        await new Promise((r) => server.listen(11470, "127.0.0.1", r));
        const { dialog } = require("electron");
        const open_ = dialog.showOpenDialog;
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [picked] });
        try {
            await open("interface", '[data-row="lang"]');
            await open("streaming", "#voidCacheFolder");
            await until(() => seen("#voidCacheFolder"), "row");
            const text = () => js(`document.querySelector("#voidCacheFolder").textContent`);
            await until(async () => (await text()).includes(home), "folder in sight");
            assert.equal(await seen("#voidCacheFolderReset"), false);
            await js(`document.querySelector("#voidCacheFolderChange").click()`);
            await until(async () => (await text()).includes(picked), "new folder in sight", 30_000);
            assert.equal(values.cacheRoot, picked);
            assert.ok(await seen("#voidCacheFolderReset"));
            await js(`document.querySelector("#voidCacheFolder").scrollIntoView({ block: "center" })`);
            await shot("cache-folder");
        } finally {
            dialog.showOpenDialog = open_;
            server.closeAllConnections();
            await new Promise((r) => server.close(r));
        }
    });
    await step("old addresses, and pages that are only ours or only Stremio's", async () => {
        await go("#/settings/enhanced/player");
        await until(() => js(`location.hash === "#/settings/player"`), "new address");
        await open("enhanced/general", "#closeToTray");
        assert.equal(await seen('[data-row="subLang"]'), false);
        assert.equal(await seen("#discordrichpresence"), false);
        await open("interface", '[data-row="lang"]');
        assert.equal(await seen("#enhanced"), false);
    });
    await step("a replaced option comes back when it was changed there or when it has an effect", async () => {
        await open("interface", '[data-row="lang"]');
        for (const row of ["zoom", "theme"]) assert.equal(await seen(`[data-row="${row}"]`), false, row);
        assert.ok(await seen('[data-row="gamepad"]')); // our controller support is off
        await update({ interfaceScale: 125, playerType: "vlc" });
        await until(() => seen('[data-row="zoom"]'), "zoom");
        await open("player", '[data-row="external"]');
        await update({ interfaceScale: 100, playerType: null });
        await until(async () => !(await seen('[data-row="external"]')), "hidden again");
    });
    await step("profile menu: themes and the card, in step with Integrations", async () => {
        await language("pt-BR");
        await go("#/");
        await sleep(800);
        const openMenu = async () => { await js(`document.querySelector('[class*="nav-menu-popup-label-"]').dispatchEvent(new MouseEvent("click", { bubbles: true }))`); await until(() => seen("[data-void-menu]"), "menu"); };
        await openMenu();
        assert.match(await js(`document.querySelector("[data-void-menu]").textContent`), /Temas.*Mostrar no Discord/s);
        await shot("profile");
        await js(`document.querySelector("#voidMenuDiscord").click()`);
        assert.equal(await js(`localStorage.getItem("discordrichpresence")`), "true");
        assert.ok(await seen("[data-void-menu]"), "the menu stays open");
        await js(`document.querySelector("[data-void-menu] a").click()`);
        await until(() => js(`location.hash === "#/settings/enhanced/themes"`), "themes");
        await open("integrations", "#voidDiscordRow");
        assert.equal(await js(`document.querySelector("#voidDiscordToggle").getAttribute("aria-checked")`), "true");
    });
    await step("a theme and a plugin with code in their names and descriptions run nothing", async () => {
        const fs = require("node:fs"), Properties = require("../../dist/core/Properties.js").default;
        const evil = `"><img src=x onerror="window.__ran=(window.__ran||0)+1">'+(window.__ran=99)+'`;
        const meta = `/**\n * @name ${evil}\n * @description ${evil}\n * @updateUrl none\n * @version 1.0.0${evil}\n * @author ${evil}\n */\n`;
        // Windows does not take these characters in a file name
        const odd = process.platform === "win32" ? "it's');window.__ran=1;('" : `a"onclick="window.__ran=1"'+(window.__ran=2)+'<img src=x onerror=window.__ran=3>`;
        const files = [[Properties.themesPath, `${odd}.theme.css`], [Properties.pluginsPath, `${odd}.plugin.js`]].map(([dir, name]) => { fs.mkdirSync(dir, { recursive: true }); return path.join(dir, name); });
        for (const file of files) fs.writeFileSync(file, meta);
        try {
            await go("#/"); await sleep(500);
            await open("enhanced/themes", ".enhanced-mod-name");
            const shown = await js(`[...document.querySelectorAll(".enhanced-mod-name")].map((e) => e.textContent)`);
            assert.ok(shown.filter((n) => n.includes("onerror")).length >= 2, `shown as text: ${JSON.stringify(shown)}`);
            await js(`document.querySelectorAll("[data-theme-file]").forEach((b) => b.click())`);
            await sleep(1000);
            assert.equal(await js("window.__ran ?? null"), null);
            assert.equal(await js(`document.querySelectorAll('.enhanced-mod-card img').length`), 0);
        } finally { for (const file of files) fs.rmSync(file, { force: true }); await js(`localStorage.setItem("currentTheme", "Default")`); }
    });
    await step("the page cannot open a program, only ask for what the app offers", async () => {
        const offered = await js("Object.keys(window.StremioEnhancedAPI)");
        for (const name of ["launchExternalPlayer", "setCustomPlayerPath", "setMpvConfigLocation"]) assert.ok(!offered.includes(name), name);
        assert.deepEqual(await js(`[typeof require, typeof process, typeof window.ipcRenderer]`), ["undefined", "undefined", "undefined"]);
    });
});
