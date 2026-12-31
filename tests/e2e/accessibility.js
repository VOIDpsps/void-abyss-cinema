// SPDX-License-Identifier: GPL-3.0-only
// Our screens, checked with axe (names, roles, contrast, structure) and with the keyboard alone:
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run test:e2e:accessibility
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { onStremioWeb } = require("./stremio-web");

onStremioWeb(__filename, "accessibility", async ({ js, go, step, until, sleep, startWith, board, language, libraryItem }) => {
    const items = Object.fromEntries([libraryItem(0, "movie", "", 104, 118), libraryItem(1, "series", "1:3", 940, 52)]);
    const lib = { library: JSON.stringify({ uid: null, items: {} }), library_recent: JSON.stringify({ uid: null, items }) };
    const axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
    /** What axe finds inside `where`, one line each. */
    const audit = async (where) => {
        await js(`window.axe ? 0 : (${JSON.stringify(axe)}, 0)`);
        await js(`if (!window.axe) { ${axe}; } 0`);
        await sleep(400);
        return js(`axe.run(${JSON.stringify(where)}, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"], resultTypes: ["violations"] }).then((r) => r.violations.flatMap((v) => v.nodes.map((n) => v.id + ": " + n.target.join(" ") + " | " + (n.any[0] ?? n.all[0] ?? n.none[0])?.message.slice(0, 170))))`);
    };
    /** Everything that reacts to a click can also be reached and used with the keyboard. */
    const mouseOnly = (where) => js(`[...document.querySelectorAll(${JSON.stringify(where)} + " *")].filter((e) => getComputedStyle(e).cursor === "pointer" && e.getClientRects().length && !e.closest("a[href], button, input, select, label, summary, [tabindex='0']") && !(e.parentElement && getComputedStyle(e.parentElement).cursor === "pointer")).map((e) => e.outerHTML.slice(0, 160))`);
    const all = [];
    const check = async (name, where) => {
        const found = [...await audit(where), ...(await mouseOnly(where)).map((h) => `mouse only: ${h}`)];
        for (const f of found) { all.push(`${name}: ${f}`); console.log(`[accessibility] ${name}: ${f}`); }
    };

    for (const theme of ["void:void-dark", "void:pink-light"]) {
        const look = theme.split(":")[1];
        await startWith({ ...lib, voidWelcome: null, currentTheme: theme, voidEpisodes: null });
        await board();
        await language("pt-BR");
        await until(() => js(`!!document.querySelector("#voidWelcome[open]")`), "welcome");
        for (const n of [1, 2, 3]) {
            await check(`${look} welcome ${n}`, "#voidWelcome");
            await js(`document.querySelector("#voidWelcome .main").click(); 0`);
        }
        await js(`document.querySelector('[class*="menu-button-container"], [class*="nav-menu-label"]')?.click(); 0`);
        await until(() => js(`!!document.querySelector("[data-void-menu] [role=button]")`), "menu");
        await check(`${look} account menu`, "[data-void-menu]");
        await js(`document.querySelector("[data-void-menu] [role=button]").click(); 0`);
        await until(() => js(`!!document.querySelector("#voidRecapWindow[open]")`), "year");
        await check(`${look} year`, "#voidRecapWindow");
        await js(`document.querySelector("#voidRecapWindow").close(); 0`);
        for (const page of ["themes", "plugins", "downloads", "general", "updates", "controller"]) {
            await go(`#/settings/enhanced/${page}`);
            await until(() => js(`location.hash.includes("${page}") && !!document.querySelector("#enhanced .enhanced-option, #enhanced .enhanced-button, #voidThemes")`), page);
            await check(`${look} ${page}`, "#enhanced");
        }
        for (const page of ["player", "integrations", "streaming"]) {
            await go(`#/settings/${page}`);
            await until(() => js(`!!document.querySelector(".enhanced-merged .enhanced-option")`), page);
            await check(`${look} ${page}`, ".enhanced-merged .enhanced-page"); // the rest of it is Stremio's
        }
    }
    await step(`${all.length} problems`, async () => assert.equal(all.length, 0));
});
