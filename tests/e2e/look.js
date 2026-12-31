// SPDX-License-Identifier: GPL-3.0-only
// Wide covers, details under the covers, menu at the top, subtitle styles and the welcome, on the
// real Stremio interface (see stremio-web.js):
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run test:e2e:look
const assert = require("node:assert/strict");
const { onStremioWeb } = require("./stremio-web");

onStremioWeb(__filename, "look", async ({ win, js, go, shot, step, reload, until, sleep, startWith, board, banner, libraryItem }) => {
    const look = (o) => ({ voidLook: JSON.stringify(o) });
    const items = Object.fromEntries([
        libraryItem(0, "movie", "", 52, 118), libraryItem(1, "series", "1:3", 30, 52), libraryItem(2, "series", "2:7", 11, 52),
        libraryItem(3, "movie", "", 104, 116), libraryItem(4, "series", "1:1", 3, 49), libraryItem(5, "series", "3:10", 37, 52), libraryItem(6, "movie", "", 20, 95),
    ]);
    const row = '[class*="continue-watching-row"]';
    const lib = { library_recent: JSON.stringify({ uid: null, items }) };

    await step("our icon in the corner, with the menu on either side; Stremio's logo in its sign-in", async () => {
        const drawn = (sel) => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); return e ? getComputedStyle(e).content.slice(0, 20) : null; })()`);
        for (const topMenu of [false, true]) {
            await startWith({ ...lib, ...look({ wideCovers: true, coverInfo: true, topMenu }), voidWelcome: "1", currentTheme: topMenu ? "void:pink-light" : "void:void-dark" });
            await board();
            assert.match(await drawn('[class*="logo-container"] > img'), /^url\("data:image\/png/);
            await sleep(500);
            await shot(`symbol-${topMenu ? "top" : "side"}`);
        }
        // What only shows for a moment or to supporters, put on the page by hand
        await js(`document.body.insertAdjacentHTML("beforeend", '<div id="probe"><div class="buffering-a"><img class="logo-a fallback-a"></div><div class="web-update-screen-a"><img class="logo-a"></div><a class="brand-a" href="#/"><img class="symbol-a"></a><div class="prompt-a"><img class="mark-a"></div><div class="buffering-a"><img id="title" class="logo-a"></div></div>'); 0`);
        for (const sel of [".fallback-a", ".web-update-screen-a img", ".symbol-a"]) assert.match(await drawn(sel), /^url\(/, sel);
        for (const sel of [".mark-a", "#title"]) assert.equal(await drawn(sel), "normal", sel);
        await js(`document.querySelector("#probe").remove(); 0`);
        await go("#/intro");
        await until(() => js(`!!document.querySelector('[class*="intro-container"] img[class*="logo"]')`), "sign-in");
        assert.equal(await drawn('[class*="intro-container"] img[class*="logo"]'), "normal");
        await sleep(500);
        await shot("symbol-intro");
    });
    await step("the banner of the board never shows through the menu", async () => {
        for (const topMenu of [true, false]) {
            await startWith({ ...lib, ...look({ wideCovers: true, coverInfo: true, topMenu }), voidWelcome: "1", currentTheme: "void:void-dark" });
            await board();
            await banner();
            // How painted the strip behind the menu is, with the page this far down
            const paint = async (y) => {
                await js(`document.querySelector('[class*="board-content-"]:has(> [class*="board-spotlight"])').scrollTop = ${y}; 0`);
                await sleep(400);
                return js(`Number(getComputedStyle(document.querySelector('[class*="with-spotlight"]'), "::after").opacity)`);
            };
            assert.equal(await paint(0), 0, "at the top the picture goes up to the edge");
            // From the first text that reaches the menu to the end of the banner
            for (const y of [80, 250, 330, 430, 700]) assert.equal(await paint(y), 1, `${y}px down`);
            await paint(330);
            await shot(`banner-${topMenu ? "top" : "side"}`);
        }
    });
    await step("the welcome opens on the first start, and only once", async () => {
        await startWith({ ...lib, voidWelcome: null, voidLook: null });
        await board();
        await until(() => js(`!!document.querySelector("#voidWelcome[open]")`), "welcome");
        await shot("welcome-1");
        const press = (sel) => js(`document.querySelector(${JSON.stringify(`#voidWelcome ${sel}`)}).click(); 0`);
        await press('[data-void="void:pink-light"]');
        await until(async () => (await js(`localStorage.getItem("currentTheme")`)) === "void:pink-light", "color");
        await press(".main");
        await shot("welcome-2");
        assert.equal(await js(`document.querySelector('#voidWelcome [aria-pressed="true"]').dataset.choice`), "wideCovers:true");
        await press('[data-choice="wideCovers:false"]');
        await until(async () => !await js(`document.documentElement.hasAttribute("data-void-wide")`), "covers off");
        await press('[data-choice="wideCovers:true"]');
        await press(".main");
        await shot("welcome-3");
        await press('[data-choice="topMenu:true"]');
        await shot("welcome-3-on");
        await press(".main");
        await until(async () => !await js(`!!document.querySelector("#voidWelcome")`), "the welcome to close");
        assert.deepEqual(JSON.parse(await js(`localStorage.getItem("voidLook")`)), { wideCovers: true, coverInfo: true, topMenu: true, sources: true });
        await reload();
        await board();
        await sleep(3000);
        assert.equal(await js(`!!document.querySelector("#voidWelcome")`), false);
    });
    for (const [name, o] of Object.entries({
        off: { wideCovers: false, coverInfo: false, topMenu: false }, wide: { wideCovers: true, coverInfo: true, topMenu: false },
        "poster-info": { wideCovers: false, coverInfo: true, topMenu: false }, top: { wideCovers: true, coverInfo: true, topMenu: true },
    })) {
        await step(`home: ${name}`, async () => {
            await startWith({ ...lib, ...look(o), voidWelcome: "1", currentTheme: "Default" });
            await board();
            await until(() => js(`!!document.querySelector('${row}')`), "continue watching");
            if (o.wideCovers) {
                await until(() => js(`document.querySelectorAll('${row} [data-void-cover]').length === 6`), "6 wide covers of 7");
                const [w, h] = await js(`(() => { const r = document.querySelector('${row} [class*="poster-container"]').getBoundingClientRect(); return [r.width, r.height]; })()`);
                assert.ok(Math.abs(w / h - 16 / 9) < 0.02, `${w}x${h}`);
            }
            if (o.coverInfo) {
                const lines = await until(() => js(`(() => { const a = [...document.querySelectorAll('${row} [data-void-info]')].map((e) => e.dataset.voidInfo); return a.length === 7 && a; })()`), "lines under the covers");
                assert.ok(lines.includes("S1 E3, 22 min left"), lines.join(" | "));
                await until(() => js(`document.querySelectorAll('[class*="board-row-poster"] [data-void-info*="2026"]').length > 5`), "year");
            }
            if (o.topMenu) {
                await shot("top-first");
                const [tabs, search, content] = await js(`['[class*="vertical-nav-bar"]', '[class*="horizontal-nav-bar"] > [class*="search-bar"]', '[class*="nav-content-container"]'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { left: r.left, right: r.right, bottom: r.bottom }; })`);
                assert.ok(tabs.right <= search.left, `the menu must not touch the search: ${JSON.stringify({ tabs, search })}`);
                assert.equal(content.left, 0);
                await js(`[...document.querySelectorAll('[class*="nav-tab-button-container"]')].find((a) => a.title === "Library").click(); 0`);
                await until(() => js(`location.hash.startsWith("#/library")`), "click on the menu");
                await shot("top-library");
                await go("#/settings/enhanced/themes");
                await until(() => js(`!!document.querySelector("#voidLookPanel")`), "panel");
                await js(`document.querySelector("#voidLookPanel").scrollIntoView(); 0`);
                await shot("top-settings");
                await go("#/");
                await js(`core.getState("ctx").then((c) => core.dispatch({ action: "Ctx", args: { action: "UpdateSettings", args: { ...c.profile.settings, boardSpotlight: { ...c.profile.settings.boardSpotlight, enabled: true } } } })).then(() => 0)`);
                await sleep(1500); await shot("top-spotlight");
                win.setSize(1040, 860); await shot("top-narrow"); win.setSize(1440, 860);
            }
            await shot(name);
        });
    }
    await step("the columns of Discover, Library and Search stay equal, and a page has the line on all or none", async () => {
        const long = "The Further Adventures of the Last Cartographer";
        const more = structuredClone(items);
        more.tt10000010.name = more.tt20000012.name = long;
        // Stremio only shows the library to who is signed in: an invented account, which nothing answers for
        const profile = JSON.parse(await js(`localStorage.getItem("profile")`));
        profile.auth = { key: "invented", user: { _id: "invented", email: "test@example.com", avatar: null, fbId: null, dateRegistered: "2026-01-01T00:00:00Z", lastModified: "2026-01-01T00:00:00Z", trakt: null, premium_expire: null, gdpr_consent: { tos: true, privacy: true, marketing: false, from: "test" } } };
        await startWith({ profile: JSON.stringify(profile), library: JSON.stringify({ uid: "invented", items: {} }), library_recent: JSON.stringify({ uid: "invented", items: more }), ...look({ wideCovers: true, coverInfo: true, topMenu: true }), voidWelcome: "1", currentTheme: "Default" });
        await board();
        const shown = (code) => js(`((cards) => (${code}))([...document.querySelectorAll('[class*="meta-items-container"] [class*="meta-item-container"]')].filter((c) => c.getClientRects().length))`);
        for (const [page, hash, lines] of [["discover", "#/discover", true], ["discover-year", "#/discover/https%3A%2F%2Fv3-cinemeta.strem.io%2Fmanifest.json/movie/year?genre=2026", true], ["library", "#/library", false], ["search", "#/search?search=a", true]]) {
            await go(hash);
            await until(() => shown(`cards.length > 5${page === "search" ? "" : ` && cards.some((c) => c.textContent.includes("${long}"))`}`), page);
            // The app looks again every 2 seconds, a few times: a slow machine may need more than one
            const from = Date.now();
            const state = () => shown(`cards.map((c) => ({ width: Math.round(c.getBoundingClientRect().width), line: !!c.querySelector("[data-void-info]") }))`);
            if (page === "discover-year") await until(() => shown(`cards.length > 5 && cards.every((c) => /tt100000[56]/.test(c.innerHTML))`), "titles of the year");
            await sleep(3000);
            if (lines) await until(async () => (await state()).every((c) => c.line), `${page}: the line under all of them`, 15_000);
            console.log(`[look] ${page}: ${Date.now() - from} ms`);
            await shot(`columns-${page}`);
            const found = await state();
            const widths = found.map((c) => c.width);
            assert.ok(Math.max(...widths) - Math.min(...widths) <= 2, `${page}: ${widths}`);
            assert.ok(found.every((c) => c.line === lines), `${page}: the line under ${found.filter((c) => c.line).length} of ${found.length}`);
        }
    });
    await startWith({ ...lib, ...look({ wideCovers: true, coverInfo: true, topMenu: true }), profile: null, voidWelcome: "1", currentTheme: "Default" });
    await board();
    await step("progress bar and play button are readable over a picture in a light and a dark theme", async () => {
        for (const theme of ["void:pink-light", "void:void-dark"]) {
            await js(`StremioEnhancedAPI.applyTheme("${theme}"); 0`);
            await until(async () => (await js(`localStorage.getItem("currentTheme")`)) === theme, theme);
            assert.equal(await js(`getComputedStyle(document.querySelector('${row} [class*="progress-bar-layer"] > div')).backgroundColor`), "rgb(255, 255, 255)");
            // This library has no saved source, so Stremio shows no play button: check the rule itself
            assert.equal(await js(`(() => { const c = document.querySelector('${row} [class*="poster-container"]'); const d = document.createElement("div"); d.className = "play-icon-layer-x"; d.style.color = "var(--action-foreground-color)"; c.append(d); const v = getComputedStyle(d).color; d.remove(); return v; })()`), "rgb(255, 255, 255)");
        }
        await js(`StremioEnhancedAPI.applyTheme("Default"); 0`);
    });
    await step("turning everything off leaves nothing behind", async () => {
        await go("#/settings/enhanced/themes");
        await until(() => js(`!!document.querySelector("#voidLook-topMenu")`), "options");
        for (const k of ["wideCovers", "coverInfo", "topMenu"]) await js(`document.getElementById("voidLook-${k}").click(); 0`);
        await go("#/");
        await sleep(800);
        assert.equal(await js(`document.querySelectorAll("[data-void-cover]").length + ["wide", "info", "top"].filter((k) => document.documentElement.hasAttribute("data-void-" + k)).length`), 0);
    });
    await step("subtitle styles change Stremio's own settings, and only the colors", async () => {
        const settings = () => js(`core.getState("ctx").then((c) => c.profile.settings)`);
        const before = await settings();
        await go("#/settings/enhanced/player");
        await until(() => js(`document.querySelector('[data-preset="plain"]')?.getAttribute("aria-pressed") === "true"`), "default style marked");
        await js(`document.querySelector('[data-preset="yellow"]').click(); 0`);
        const after = await until(async () => { const s = await settings(); return s.subtitlesTextColor === "#FFE27AFF" && s; }, "yellow");
        const changed = Object.keys(after).filter((k) => JSON.stringify(after[k]) !== JSON.stringify(before[k]));
        assert.deepEqual(changed.sort(), ["subtitlesOutlineColor", "subtitlesTextColor"].slice(before.subtitlesOutlineColor === after.subtitlesOutlineColor ? 1 : 0));
        await until(() => js(`document.querySelector('[data-preset="yellow"]').getAttribute("aria-pressed") === "true"`), "style marked");
        await js(`document.querySelector(".void-subs").scrollIntoView(); 0`);
        await shot("subtitles");
    });
});
