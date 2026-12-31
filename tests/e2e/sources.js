// SPDX-License-Identifier: GPL-3.0-only
// The sources of a title under one button for each quality, on Stremio's real page (see stremio-web.js).
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run test:e2e:sources
const assert = require("node:assert/strict");
const { onStremioWeb } = require("./stremio-web");

const hash = (n) => n.toString(16).padStart(40, "0");
const text = (release, seeds, size, site, more = "") => `${release}\n👤 ${seeds} 💾 ${size} ⚙️ ${site}${more}`;
const SOURCES = [
    ["Torrentio\n4k", text("Show 2021 S01E01 2160p WEB-DL DDP5 1", 0, "7.25 GB", "ThePirateBay")],
    ["Torrentio\n4k DV | HDR10+", text("Show.S01E01.2160p.WEB-DL.DV.HDR10+.H.265-GRP", 41, "9.8 GB", "1337x", "\n🇬🇧 / 🇧🇷")],
    ["Torrentio\n1080p DV | HDR", text("Show.S01E01-06.1080p.WEB-DL.ITA-ENG.DDP5.1.Atmos.DV.HDR.H.265-G66\nShow.S01E01.1080p.WEB-DL.DDP5.1.Atmos.DV.HDR.H.265-G66.mkv", 2, "2.57 GB", "1337x", "\n🇬🇧 / 🇮🇹")],
    ["Torrentio\n1080p", text("Show S01E01 1080p WEB H264-Crab", 220, "3.65 GB", "EZTV")],
    ["Torrentio\n1080p", text("Show (2021) S01 (1080p WEB-DL x265 10bit EAC3 5.1 Silence)", 310, "1.62 GB", "1337x")],
    ["Torrentio\n1080p", text("Show.S01E01.MULTi.1080p.WEBRiP.x265-KAF", 0, "1.81 GB", "EXT", "\nMulti Audio")],
    ["Torrentio\n720p", text("Show.S01E01.720p.WEB.x264", 78, "739.29 MB", "EZTV")],
].map(([name, description], i) => ({ infoHash: hash(i + 1), fileIdx: 0, name, description }));

onStremioWeb(__filename, "sources", async ({ win, js, go, shot, step, until, sleep, startWith, board, language, installAddon }) => {
    const page = "#/detail/series/tt20000012/tt20000012:1:1";
    /** The list as it is seen, from the top: buttons as "[4K]" and rows by the number of people. */
    const seen = () => js(`[...document.querySelectorAll('.void-quality, [class*="stream-"]:has(> [class*="info-"])')].filter((e) => e.getClientRects().length).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((e) => e.matches(".void-quality") ? "[" + e.querySelector("b").textContent + (e.getAttribute("aria-expanded") === "true" ? " open]" : "]") : e.querySelector(".void-people")?.firstChild.textContent ?? "?").join(" ")`);
    const click = (quality) => js(`document.querySelector('.void-quality[data-quality="${quality}"]').click()`);
    const expect = async (list, why) => { await until(async () => (await seen()) === list, why, 6000).catch(async () => assert.equal(await seen(), list, why)); };

    await startWith({ voidWelcome: "1", currentTheme: "Default", voidQualities: null });
    await board();
    await installAddon(SOURCES);
    await step("one button for each quality, all closed the first time", async () => {
        await go(page);
        await expect("[4K] [1080p] [720p]", "the buttons");
        assert.equal(await js(`document.querySelectorAll(".void-quality .void-hdr").length`), 0, "HDR is only told in the sources");
        await shot("closed");
    });
    await step("a quality opens with the most people first and nobody at the end; opening another closes it", async () => {
        await click("1080p");
        await expect("[4K] [1080p open] 310 220 2 0 [720p]", "1080p");
        await shot("1080p");
        await click("4k");
        await expect("[4K open] 41 0 [1080p] [720p]", "4K");
        await shot("4k");
        await click("4k");
        await expect("[4K] [1080p] [720p]", "closed again");
    });
    await step("audio, size, site and HDR in sight, in the language of the interface", async () => {
        await click("1080p");
        const facts = () => js(`[...document.querySelectorAll(".void-facts")].filter((e) => e.getClientRects().length).map((e) => [...e.children].map((c) => c.firstChild.nodeType === 3 ? c.firstChild.textContent : c.textContent).join(" | "))`);
        await until(async () => (await facts()).length === 4, "the rows");
        const list = await facts();
        assert.ok(list.includes("SDR | 310 | 1.62 GB | 1337x"), list.join("\n"));
        assert.ok(list.includes("Dolby Vision | HDR | 2 | 2.57 GB | 1337x | Audio: English, Italian"), list.join("\n"));
        assert.ok(list.some((l) => l.endsWith("Audio: Several languages")), list.join("\n"));
        await language("pt-BR");
        await until(async () => (await facts()).some((l) => l.endsWith("Áudio: Inglês, Italiano")), "Portuguese", 6000);
        assert.equal(await js(`document.querySelectorAll(".void-mine").length`), 1, "Portuguese is in one source, closed now");
        await click("4k");
        await until(() => js(`[...document.querySelectorAll(".void-mine")].some((e) => e.getClientRects().length && e.textContent === "Português (Brasil)")`), "the language of the person");
        await shot("pt");
        await click("1080p");
        await language("en");
        await until(async () => (await facts()).some((l) => l.endsWith("Audio: English, Italian")), "English", 6000);
    });
    await step("the tab key follows what is seen", async () => {
        await js(`document.querySelector('.void-quality[data-quality="1080p"]').focus(); 0`);
        win.webContents.focus();
        const at = [];
        for (let i = 0; i < 5; i++) {
            for (const type of ["keyDown", "keyUp"]) win.webContents.sendInputEvent({ type, keyCode: "Tab" });
            await sleep(150);
            at.push(await js(`document.activeElement.querySelector(".void-people")?.firstChild.textContent ?? document.activeElement.dataset.quality ?? document.activeElement.className`));
        }
        assert.deepEqual(at, ["310", "220", "2", "0", "720p"]);
    });
    await step("a movie starts closed, and the series goes on with the quality of the last time", async () => {
        await go("#/detail/movie/tt10000010/tt10000010");
        await expect("[4K] [1080p] [720p]", "a movie");
        await click("4k");
        await expect("[4K open] 41 0 [1080p] [720p]", "4K in the movie");
        await go("#/"); await sleep(600);
        await go(page);
        await expect("[4K] [1080p open] 310 220 2 0 [720p]", "1080p again");
    });
    await step("a click plays the source of that row, and the quality of the last one used opens by itself", async () => {
        await click("720p");
        await expect("[4K] [1080p] [720p open] 78", "720p");
        await js(`[...document.querySelectorAll('[class*="stream-"]:has(> [class*="info-"])')].find((e) => e.getClientRects().length).click()`);
        await until(() => js(`location.hash.startsWith("#/player")`), "the player");
        const stream = JSON.parse(require("node:zlib").inflateSync(Buffer.from(decodeURIComponent((await js("location.hash")).split("/")[2]), "base64")));
        assert.equal(stream.infoHash, hash(7));
        await sleep(1500);
        await go("#/"); await sleep(600);
        await go(page);
        await until(() => js(`!!document.querySelector(".route-container:last-child [data-last-used]")`), "the mark of Stremio");
        await expect("[4K] [1080p] [720p open] 78", "720p by itself");
        await shot("last-used");
        await click("720p");
        await go("#/"); await sleep(600);
        await go(page);
        await expect("[4K] [1080p] [720p]", "closed by hand, it stays closed");
        await click("720p");
    });
    await step("a light theme, and hundreds of sources", async () => {
        await js(`StremioEnhancedAPI.applyTheme("void:pink-light"); 0`);
        await click("1080p"); await sleep(400); await shot("light");
        const contrast = await js(`(() => { const s = getComputedStyle(document.querySelector(".void-hdr")), n = (c) => { const x = document.createElement("canvas").getContext("2d", { willReadFrequently: true }); x.fillStyle = c; x.fillRect(0, 0, 1, 1); const [r, g, b] = [...x.getImageData(0, 0, 1, 1).data].map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, a = n(s.color), b = n(s.backgroundColor); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); })()`);
        assert.ok(contrast >= 4.5, `HDR is hard to read: ${contrast}`);
        await js(`StremioEnhancedAPI.applyTheme("Default"); 0`);
        globalThis.e2eSource = Array.from({ length: 600 }, (_, i) => ({ ...SOURCES[i % 7], infoHash: hash(100 + i) }));
        await go("#/"); await sleep(300);
        await js(`window.__long = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long = Math.max(window.__long, e.duration); }).observe({ entryTypes: ["longtask"] }); 0`);
        await go("#/detail/movie/tt10000012/tt10000012");
        await until(() => js(`document.querySelector(".route-container:last-child .void-many")?.textContent.includes("172")`), "the buttons", 15_000);
        await sleep(500);
        const loading = await js("window.__long"); await js("window.__long = 0; 0");
        await click("720p"); await sleep(700);
        console.log(`[sources] 600 sources: longest pause ${Math.round(loading)} ms at the start, ${Math.round(await js("window.__long"))} ms on opening a quality`);
        assert.ok(await js("window.__long") < 500, "opening takes too long");
        const list = `document.querySelector(".route-container:last-child [data-void-sources]")`;
        const scroll = (to) => js(`(() => { let p = ${list}; while (p && !(p.scrollHeight > p.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement; p.scrollTop = ${to}; return p.scrollTop; })()`);
        /** What is really seen at the place of this button, and how far it is from the top of the list. */
        const at = (quality) => js(`(() => { const b = ${list}.querySelector('[data-quality="${quality}"]'), r = b.getBoundingClientRect(); let p = b.parentElement; while (!/auto|scroll/.test(getComputedStyle(p).overflowY)) p = p.parentElement; const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { seen: b.contains(e), top: Math.round(r.top - p.getBoundingClientRect().top) }; })()`);
        // From the start, little by little: the closed ones leave, and nothing is ever over the button of the open list
        for (let y = 0; y <= 400; y += 20) {
            await scroll(y); await sleep(40);
            const now = await js(`(() => { const o = ${list}.querySelector('[aria-expanded="true"]').getBoundingClientRect(); return [...${list}.querySelectorAll('[aria-expanded="false"]')].filter((b) => { const r = b.getBoundingClientRect(); return r.bottom > o.top + 1 && r.top < o.bottom - 1; }).map((b) => b.dataset.quality); })()`);
            assert.deepEqual(now, [], `over the button at ${y}`);
        }
        await scroll(6000); await sleep(400);
        const held = await at("720p");
        assert.ok(held.seen && held.top <= 10, `the button of the open list stays at the top: ${JSON.stringify(held)}`);
        assert.equal((await at("1080p")).seen, false, "only that one");
        await shot("held");
        await click("1080p"); await sleep(500);
        assert.ok((await at("1080p")).seen, "opening another from there shows its button");
        assert.ok(await js(`(() => { const r = ${list}.querySelector("[data-void-first]").getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; })()`), "and its first source");
        await scroll(1e6); await sleep(300);
        assert.ok((await at("720p")).seen, "the next button comes after the list");
        // With room after the list, as in a very low window
        await js(`${list}.style.paddingBottom = "1500px"; 0`);
        await scroll(1e6); await sleep(300);
        assert.equal((await at("1080p")).seen, false, "and the open one leaves with its last source");
        await js(`${list}.style.paddingBottom = ""; 0`);
        await scroll(3000); await sleep(300);
        assert.equal((await at("1080p")).top, held.top);
        await click("1080p"); await sleep(400);
        for (const q of ["4k", "1080p", "720p"]) assert.ok((await at(q)).seen, `closed: ${q} in sight`);
        globalThis.e2eSource = SOURCES;
    });
    await step("turning it off leaves the list as Stremio made it", async () => {
        await go("#/settings/enhanced/themes");
        await until(() => js(`!!document.querySelector("#voidLook-sources")`), "option");
        await js(`document.querySelector("#voidLook-sources").click(); 0`);
        await go(page);
        await until(() => js(`document.querySelectorAll('.route-container:last-child [class*="stream-"]:has(> [class*="info-"])').length === 7`), "the rows");
        await sleep(600);
        assert.equal(await js(`document.querySelectorAll(".void-quality, .void-facts, .void-rest, [data-void-sources], [data-void-closed]").length`), 0);
        assert.equal(await js(`[...document.querySelectorAll('.route-container:last-child [class*="stream-"]:has(> [class*="info-"])')].every((e) => e.getClientRects().length)`), true);
        await shot("off");
    });
    await step("sources without a quality stay in a plain list", async () => {
        await go("#/settings/enhanced/themes");
        await until(() => js(`!!document.querySelector("#voidLook-sources")`), "option");
        await js(`document.querySelector("#voidLook-sources").click(); 0`);
        globalThis.e2eSource = [{ externalUrl: "https://example.com/a", name: "Service A", description: "Subscription" }, { externalUrl: "https://example.com/b", name: "Service B", description: "Subscription" }];
        await go("#/detail/movie/tt10000011/tt10000011");
        await until(() => js(`document.querySelectorAll('.route-container:last-child [class*="stream-"]:has(> [class*="info-"])').length === 2`), "the services");
        await sleep(600);
        assert.equal(await js(`document.querySelectorAll(".route-container:last-child :is(.void-quality, .void-facts)").length`), 0);
    });
});
