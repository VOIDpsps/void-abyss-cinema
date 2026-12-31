// SPDX-License-Identifier: GPL-3.0-only
// The settings pages of the original, translated, on the real Stremio interface (see stremio-web.js):
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run test:e2e:language
const assert = require("node:assert/strict");
const { onStremioWeb } = require("./stremio-web");

const PAGES = ["themes", "plugins", "marketplace", "downloads", "player", "controller", "general", "server", "updates"];
// Names and numbers, the same in every language
const SAME = /^(Downloads|This product uses the TMDB API.*|Void|Coral|Português.*|English|Español|Français|Deutsch|Italiano|日本語|Plugins?|Player|MPV|VLC|HTML5|PotPlayer|Stremio Service|ArtCNN.*|Anime4K.*|FSRCNNX.*|AMD CAS.*|Xbox.*|PlayStation.*|Nintendo.*|REVENGE977|VOIDpsps|The Void's Abyss Cinema.*|[\d\s:.,%×xsm+–-]+|[A-Z0-9 ()/✕○□△+-]{1,9}|(LB|RB|LT|RT|L3|R3|D-\w+|View|Menu|Start|Select).*|\d+(\.\d+)?(ms|px|%)?|v\d.*|[●&•·( ).]+)$/;

onStremioWeb(__filename, "language", async ({ js, go, shot, step, until, sleep, startWith, board, language }) => {
    const clean = { voidWelcome: "1", currentTheme: "Default" };
    const texts = () => js(`(() => {
        const out = [], w = document.createTreeWalker(document.querySelector("#enhanced"), NodeFilter.SHOW_TEXT);
        while (w.nextNode()) { const s = w.currentNode.data.replace(/\\s+/g, " ").trim(); if (s && !w.currentNode.parentElement.closest('style, script, .enhanced-option[style*="display: none"]')) out.push(s); }
        return [...document.querySelectorAll("[data-enhanced-nav] a")].map((e) => e.textContent.trim()).concat(out);
    })()`);
    let english;
    await step("English stays as it is", async () => {
        await startWith(clean);
        await board();
        await go("#/settings/enhanced/general");
        await until(() => js(`!!document.querySelector("#enhanced .enhanced-option")`), "settings");
        await sleep(2500);
        english = new Set(await texts());
        assert.ok(english.has("Close to system tray"));
    });
    await step("Portuguese: nothing is left in English", async () => {
        await startWith(clean);
        await board();
        await language("pt-BR");
        for (const page of PAGES) {
            await go(`#/settings/enhanced/${page}`);
            await until(() => js(`!!document.querySelector("#enhanced .enhanced-option")`), "settings");
            await sleep(700);
            await shot(`pt-${page}`);
        }
        await sleep(1500);
        const now = await texts();
        assert.ok(now.includes("Fechar para a bandeja"));
        const credits = await js(`document.querySelector('[data-enhanced-nav="footer"]').textContent`);
        assert.match(credits, /Desenvolvido por:\s*VOIDpsps\s*Versão aperfeiçoada do Stremio Enhanced, criado por REVENGE977\s*Sem vínculo/);
        await js(`document.querySelector('[data-enhanced-nav="footer"]').scrollIntoView({ block: "end" })`);
        await shot("credits");
        const left = [...new Set(now)].filter((s) => english.has(s) && !SAME.test(s));
        if (left.length) console.log(left.map((s) => `   ? ${s}`).join("\n"));
        assert.deepEqual(left, []);
    });
    await step("changing the language on the page, both ways", async () => {
        await go("#/settings/enhanced/general");
        const pick = async (l) => {
            await language(l);
            return texts();
        };
        assert.ok((await pick("de-DE")).includes("In den Infobereich schließen"));
        assert.ok((await pick("eng")).includes("Close to system tray"));
        assert.ok((await pick("ja-JP")).includes("閉じるとトレイに格納"));
        const all = await pick("pt-BR");
        for (const text of ["Fechar para a bandeja", "Mostrar no menu", "Chave do TMDB", "Capas largas", "Amarelo de cinema", "Cores escuras"]) assert.ok(all.some((x) => x.toLowerCase() === text.toLowerCase()), text);
    });
    await step("Integrations: our option in place of Stremio's, with the options of the card below it", async () => {
        await go("#/settings/integrations");
        await until(() => js(`!!document.querySelector("#voidDiscordRow")`), "row");
        // Stremio only draws its own with the embedded player: here a copy stands for it
        await js(`(() => { const r = document.querySelector('[data-row="trakt"]').cloneNode(true); r.dataset.row = "discord"; r.id = "theirs"; document.querySelector("#voidDiscordRow").after(r); })()`);
        await sleep(300);
        assert.equal(await js(`document.querySelectorAll("#voidDiscordRow").length`), 1);
        assert.equal(await js(`getComputedStyle(document.querySelector("#theirs")).display`), "none");
        assert.equal(await js(`document.querySelector('[data-row="discord"]').id`), "voidDiscordRow");
        assert.match(await js(`document.querySelector("#voidDiscordRow").textContent`), /Mostrar no Discord/);
        const checked = (id) => js(`document.getElementById(${JSON.stringify(id)}).getAttribute("aria-checked")`);
        assert.equal(await checked("voidDiscordToggle"), "false");
        await js(`document.querySelector("#voidDiscordToggle").click()`);
        assert.equal(await checked("voidDiscordToggle"), "true");
        await js(`document.querySelector("#theirs").remove()`);
        await shot("integrations");
        await js(`document.querySelector("#voidDiscordMore").click()`);
        await until(() => js(`(() => { const b = document.querySelector("#voidCardOptions").getBoundingClientRect(); return b.height > 0 && b.top >= 0 && b.top < innerHeight / 2; })()`), "the other options in sight");
        assert.equal(await js(`document.querySelector("#discordrichpresence").getBoundingClientRect().height`), 0); // one is enough
        assert.equal(await checked("discordrichpresence"), "true");
        await js(`document.querySelector("#discordrichpresence").click()`);
        await until(async () => (await checked("voidDiscordToggle")) === "false", "off in both");
    });
});
