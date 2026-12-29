// SPDX-License-Identifier: GPL-3.0-only
// The settings pages of the original, translated, on the real Stremio interface (see stremio-web.js):
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run test:e2e:language
const assert = require("node:assert/strict");
const { onStremioWeb } = require("./stremio-web");

const PAGES = ["themes", "plugins", "marketplace", "player", "controller", "general", "server", "updates"];
// Names and numbers, the same in every language
const SAME = /^(This product uses the TMDB API.*|Void|Coral|Português.*|English|Español|Français|Deutsch|Italiano|日本語|Plugins?|Player|MPV|VLC|HTML5|PotPlayer|Stremio Service|ArtCNN.*|Anime4K.*|FSRCNNX.*|AMD CAS.*|Xbox.*|PlayStation.*|Nintendo.*|REVENGE977|VOIDpsps|The Void's Abyss Cinema.*|[\d\s:.,%×xsm+–-]+|[A-Z0-9 ()/✕○□△+-]{1,9}|(LB|RB|LT|RT|L3|R3|D-\w+|View|Menu|Start|Select).*|\d+(\.\d+)?(ms|px|%)?|v\d.*|[●&•·( ).]+)$/;

onStremioWeb(__filename, "language", async ({ js, go, shot, step, until, sleep, startWith, board }) => {
    const card = (language) => ({ discordCard: JSON.stringify({ language }), voidWelcome: "1", currentTheme: "Default" });
    const texts = () => js(`(() => {
        const out = [], w = document.createTreeWalker(document.querySelector("#enhanced"), NodeFilter.SHOW_TEXT);
        while (w.nextNode()) { const s = w.currentNode.data.replace(/\\s+/g, " ").trim(); if (s && !w.currentNode.parentElement.closest('style, script, .enhanced-option[style*="display: none"]')) out.push(s); }
        return [...document.querySelectorAll("[data-enhanced-nav] a")].map((e) => e.textContent.trim()).concat(out);
    })()`);
    let english;
    await step("English stays as it is", async () => {
        await startWith(card("en"));
        await board();
        await go("#/settings/enhanced/general");
        await until(() => js(`!!document.querySelector("#enhanced .enhanced-option")`), "settings");
        await sleep(2500);
        english = new Set(await texts());
        assert.ok(english.has("Close to system tray"));
    });
    await step("Portuguese: nothing is left in English", async () => {
        await startWith(card("pt-BR"));
        await board();
        for (const page of PAGES) {
            await go(`#/settings/enhanced/${page}`);
            await until(() => js(`!!document.querySelector("#enhanced .enhanced-option")`), "settings");
            await sleep(700);
            await shot(`pt-${page}`);
        }
        await sleep(1500);
        const now = await texts();
        assert.ok(now.includes("Fechar para a bandeja"));
        const left = [...new Set(now)].filter((s) => english.has(s) && !SAME.test(s));
        if (left.length) console.log(left.map((s) => `   ? ${s}`).join("\n"));
        assert.deepEqual(left, []);
    });
    await step("changing the language on the page, both ways", async () => {
        await go("#/settings/enhanced/general");
        const pick = async (l) => {
            await js(`(() => { const s = document.querySelector("#discordCard-language"); s.value = ${JSON.stringify(l)}; s.dispatchEvent(new Event("change", { bubbles: true })); })()`);
            await sleep(400);
            return texts();
        };
        assert.ok((await pick("de")).includes("In den Infobereich schließen"));
        assert.ok((await pick("en")).includes("Close to system tray"));
        assert.ok((await pick("ja")).includes("閉じるとトレイに格納"));
        assert.ok((await pick("pt-BR")).includes("Fechar para a bandeja"));
    });
});
