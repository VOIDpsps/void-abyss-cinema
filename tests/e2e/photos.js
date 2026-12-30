// SPDX-License-Identifier: GPL-3.0-only
// Takes again the pictures of the README that show our own screens, with invented titles, in
// Portuguese. The home screen and the themes (docs/home.jpg, wide-covers.jpg, theme-*.jpg) are not
// here: those were taken by hand, with a real library.
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run photos
const fs = require("node:fs");
const path = require("node:path");
const { app } = require("electron");
if (app) app.commandLine.appendSwitch("force-device-scale-factor", "2");
const { onStremioWeb } = require("./stremio-web");
const docs = path.join(__dirname, "../../docs");

onStremioWeb(__filename, "photos", async ({ win, js, go, until, sleep, startWith, board, language, libraryItem }) => {
    win.setSize(1440, 1000);
    const items = Object.fromEntries([libraryItem(0, "movie", "", 104, 118), libraryItem(1, "series", "1:3", 940, 52), libraryItem(2, "series", "2:7", 2310, 52), libraryItem(3, "movie", "", 95, 116), libraryItem(4, "series", "1:1", 610, 49), libraryItem(5, "series", "3:10", 370, 52)]);
    const has = (sel) => until(() => js(`!!document.querySelector(${JSON.stringify(sel)})`), sel);
    /** `first` to `last` (the end of the window when it does not fit), with a little room around. */
    const photo = async (name, first, last = first, height = 900, room = 12) => {
        await js(`document.querySelector(${JSON.stringify(first)}).scrollIntoView({ block: "start" }); 0`);
        await js(`document.activeElement?.blur(); 0`);
        await sleep(1200);
        const r = await js(`(() => { const a = document.querySelector(${JSON.stringify(first)}).getBoundingClientRect(), b = document.querySelector(${JSON.stringify(last)}).getBoundingClientRect(); return { x: a.x, y: a.y, width: Math.max(a.width, b.width), bottom: Math.min(b.bottom, innerHeight) }; })()`);
        const image = await win.webContents.capturePage({ x: Math.round(r.x - room), y: Math.round(r.y - room), width: Math.round(r.width + 2 * room), height: Math.round(Math.min(r.bottom - r.y, height) + 2 * room) });
        fs.writeFileSync(path.join(docs, `${name}.jpg`), image.toJPEG(86));
        console.log(`[photos] ${name} ${JSON.stringify(image.getSize())}`);
    };
    await startWith({ library: JSON.stringify({ uid: null, items: {} }), library_recent: JSON.stringify({ uid: null, items }), voidWelcome: null, voidLook: null, voidRecap: null, voidOwnColor: "#1f8a8a", currentTheme: "void:void-dark", discordrichpresence: "true" });
    await board();
    await language("pt-BR");
    await has("#voidWelcome[open]");
    await photo("welcome", "#voidWelcome", "#voidWelcome", 900, 0);
    await js(`document.querySelector("#voidWelcome").close(); 0`);

    await go("#/settings/enhanced/themes");
    await has("#voidThemes");
    await photo("settings-themes", "#voidThemes", "#voidThemes", 690);
    await go("#/settings/integrations");
    await has("#voidDetails-key");
    await photo("settings", ".enhanced-merged .enhanced-page", ".enhanced-merged .enhanced-page", 760);
    await go("#/settings/player");
    await has("#skipSegments");
    // From the font of the subtitles on
    await until(() => js(`(() => { const row = [...document.querySelectorAll(".enhanced-merged .enhanced-page *")].find((o) => o.textContent.trim() === "Fonte da legenda")?.closest(".enhanced-option, [class*=option-container], [class*=option]:has(select), [class*=option]:has(input)"); if (row) row.id ||= "photoFont"; return row?.id; })()`), "font");
    const font = await js(`[...document.querySelectorAll(".enhanced-merged .enhanced-page *")].find((o) => o.textContent.trim() === "Fonte da legenda").closest("[id]").id`);
    await photo("player", `#${font}`, ".enhanced-merged .enhanced-page", 620);
    await go("#/settings/enhanced/controller");
    await has("#enhancedControllerGlyphSelect");
    await photo("controller", `#enhanced [data-category="controller"] .enhanced-subsection-title`, "#enhanced", 620);

    await go("#/settings/integrations");
    await has("#voidDetails-key");
    await js(`(() => { document.querySelector("#voidDetails-key").value = "0123456789abcdef0123456789abcdef"; document.querySelector("#voidDetails-save").click(); })()`);
    await has("#voidDetails-remove");
    await go("#/detail/movie/tt10000012");
    await has("#voidDetails .similar a");
    await sleep(1500);
    fs.writeFileSync(path.join(docs, "details.jpg"), (await win.webContents.capturePage()).resize({ width: 1600, quality: "best" }).toJPEG(86));

    await go("#/settings/enhanced/general");
    await has("#voidRecap-open");
    await js(`document.querySelector("#voidRecap-open").click(); 0`);
    await until(() => js(`document.querySelector("#voidRecapWindow")?.innerText.includes("Gêneros")`), "year");
    await photo("year", "#voidRecapWindow", "#voidRecapWindow", 900, 0);
});
