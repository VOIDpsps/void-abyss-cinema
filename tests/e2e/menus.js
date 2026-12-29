// SPDX-License-Identifier: GPL-3.0-only
// Settings on the real Stremio interface: a single entry for each subject, our options together with
// Stremio's, and nothing of Stremio's out of reach.
//
//   npm run dist && npm run test:e2e:menus
const assert = require("node:assert/strict");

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
        assert.deepEqual(links.filter((l) => l !== "account").slice(0, 9), ["enhanced/themes", "enhanced/plugins", "enhanced/marketplace", "player", "integrations", "streaming", "enhanced/controller", "enhanced/general", "enhanced/updates"]);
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
        await shot("streaming");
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
});
