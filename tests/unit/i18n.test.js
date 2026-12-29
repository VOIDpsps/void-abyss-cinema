// SPDX-License-Identifier: GPL-3.0-only
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const dist = path.resolve(__dirname, "../../dist");
const { UI, setLang, t, tHtml } = require(path.join(dist, "i18n/translate.js"));
const { LANGS } = require(path.join(dist, "discord-card/texts.js"));

const holes = (s) => (s.match(/\{\d\}/g) ?? []).sort().join();
const tags = (s) => (s.match(/<[^>]*>/g) ?? []).sort().join();

test("every text has the six languages, the same moving parts and no tags but bold", () => {
    for (const [en, row] of Object.entries(UI)) {
        assert.equal(row.length, 6, en);
        for (const text of row) {
            assert.ok(text && text === text.trim(), en);
            assert.equal(holes(text), holes(en), `${en} -> ${text}`);
            assert.match(tags(text), /^(<\/?(b|strong)>,?)*$/, text); // bold and nothing else
            if (!en.includes("<")) assert.equal(tags(text), "", text);
        }
    }
});

test("known texts, moving parts, unknown texts and going back to English", () => {
    setLang("pt-BR");
    assert.equal(t("  General "), " Geral ");
    assert.equal(t("Pause When\n   Minimized"), "Pausar ao minimizar");
    assert.equal(t("● Up to date (v0.4.0)"), "● Atualizado (v0.4.0)");
    assert.equal(t("2 episodes cached (1.20 GB)."), "2 episódios guardados (1.20 GB).");
    assert.equal(t("Something the original adds later"), "Something the original adds later");
    assert.equal(tHtml("plain"), null);
    assert.equal(tHtml("<b>unknown</b>"), null);
    assert.equal(setLang("pt-BR"), false);
    for (const lang of LANGS) { setLang(lang); assert.ok(t("Quit")); }
    assert.equal(setLang("en"), true);
    assert.equal(t("General"), "General");
});

test("a translated text is never taken for another English one", () => {
    for (const lang of LANGS.filter((l) => l !== "en")) {
        for (const en of Object.keys(UI).filter((k) => !/\{\d\}/.test(k))) {
            setLang(lang);
            const once = t(en);
            const twice = t(once);
            assert.equal(twice, once, `${lang}: ${en} -> ${once} -> ${twice}`);
        }
    }
    setLang("en");
});

test("the language of Stremio, with the codes it uses now and the old ones", () => {
    const { fromStremio } = require(path.join(dist, "i18n/live.js"));
    for (const [code, lang] of [["pt-BR", "pt-BR"], ["pt-PT", "pt-BR"], ["por", "pt-BR"], ["en-US", "en"], ["eng", "en"], ["es-ES", "es"], ["fre", "fr"], ["ja-JP", "ja"], ["pl-PL", "en"], [undefined, "en"], ["", "en"]]) assert.equal(fromStremio(code), lang, String(code));
});
