// SPDX-License-Identifier: GPL-3.0-only
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const Module = require("node:module");
const dist = path.resolve(__dirname, "../../dist");
const { parseLibrary } = require(path.join(dist, "recap/library.js"));
const { topGenres, turnOfYear, yearOf } = require(path.join(dist, "recap/stats.js"));
const { newEpisodes, noticeOf } = require(path.join(dist, "episodes/news.js"));
const { EPISODE_TEXTS } = require(path.join(dist, "episodes/texts.js"));
const { RECAP_TEXTS, genreName } = require(path.join(dist, "recap/texts.js"));
const { LANGS } = require(path.join(dist, "discord-card/texts.js"));
const load = Module._load;
Module._load = (id, ...rest) => (id === "electron" ? { app: {}, ipcMain: {} } : load(id, ...rest));
const { pngOf } = require(path.join(dist, "recap/main.js"));
const { safeNotice } = require(path.join(dist, "episodes/main.js"));
Module._load = load;

const H = 3600_000;
const lib = (...rows) => parseLibrary([JSON.stringify({ items: Object.fromEntries(rows.map(([id, type, hours, last]) => [id, { _id: id, name: id, type, poster: "", state: { overallTimeWatched: hours * H, lastWatched: last } }])) })]);
const at = (s) => new Date(s).getTime();

test("the year: the first one is approximate, the next ones are exact", () => {
    const december = lib(["a", "series", 10, "2026-05-01T12:00:00"], ["b", "movie", 2, "2026-07-01T12:00:00"], ["old", "movie", 2, "2024-07-01T12:00:00"], ["live", "tv", 50, "2026-07-01T12:00:00"]);
    const first = turnOfYear(null, december, "me", at("2026-12-29T12:00:00"));
    const y = yearOf(december, first.base);
    assert.deepEqual([y.year, y.exact, y.minutes, y.movies, y.series, y.top[0].id], [2026, false, 720, 1, 1, "a"]);
    assert.equal(turnOfYear(first, december, "me", at("2026-12-31T23:00:00")), null);

    const second = turnOfYear(first, december, "me", at("2027-01-01T09:00:00"));
    assert.equal(second.past[0].minutes, 720);
    assert.equal(yearOf(december, second.base).minutes, 0);
    const june = lib(["a", "series", 13, "2027-06-01T12:00:00"], ["b", "movie", 2, "2026-07-01T12:00:00"], ["new", "movie", 1.5, "2027-06-01T12:00:00"], ["glance", "movie", 0.05, "2027-06-01T12:00:00"]);
    const now = yearOf(june, second.base);
    assert.deepEqual([now.exact, now.since, now.minutes, now.movies, now.series], [true, 0, 270, 1, 1]);
    // Opened for the first time in March: the screen says since when it counts
    assert.ok(yearOf(june, { ...second.base, at: at("2027-03-10T12:00:00") }).since > 0);
});

test("the year: another account starts again, and a broken library is an empty one", () => {
    const items = lib(["a", "series", 10, "2026-05-01T12:00:00"]);
    const mine = turnOfYear(null, items, "me", at("2026-12-29T12:00:00"));
    assert.deepEqual(turnOfYear(mine, items, "other", at("2026-12-30T12:00:00")).past, []);
    assert.deepEqual(parseLibrary([null, "{", "[]", '{"items":{"x":null,"y":{"_id":1}}}']), []);
    assert.equal(parseLibrary(['{"items":{"x":{"_id":"x","name":"X","type":"movie"}}}'])[0].total, 0);
});

test("the year: genres weigh by time", () => {
    const top = [{ id: "a", minutes: 100 }, { id: "b", minutes: 60 }, { id: "c", minutes: 50 }];
    assert.deepEqual(topGenres(top, new Map([["a", ["Drama"]], ["b", ["Comedy", "Crime"]], ["c", ["Comedy"]]])), ["Comedy", "Drama", "Crime"]);
    assert.equal(genreName("Sci-Fi", "pt-BR"), "Ficção científica");
    assert.equal(genreName("Sci-Fi", "en"), "Sci-Fi");
});

test("new episodes: nothing at the start, each one once, never a spoiler or one still to come", () => {
    const names = new Map([["tt1", "One"], ["tt2", "Two"]]);
    const v = (id, released = "2026-12-29") => ({ videoId: id, videoReleased: released });
    const now = at("2026-12-29T12:00:00Z"), list = { items: { tt1: [v("tt1:1:1")] } };
    // The list only arrives after the first look: old episodes are still not news
    const offline = newEpisodes(undefined, names, null, "me", now);
    assert.equal(newEpisodes({ items: { tt1: [v("tt1:1:1", "2026-11-01")] } }, names, offline.told, "me", now).news.length, 0);
    const start = newEpisodes(list, names, null, "me", now);
    assert.equal(start.news.length, 0);
    list.items.tt1.push(v("tt1:1:2"), v("tt1:1:3", "2027-01-05"));
    const one = newEpisodes(list, names, start.told, "me", now);
    assert.deepEqual(one.news.map((n) => n.video), ["tt1:1:2"]);
    assert.deepEqual(noticeOf(one.news, EPISODE_TEXTS["pt-BR"]), { title: "One", body: "O episódio S1 E2 já saiu.", hash: "#/detail/series/tt1" });
    assert.equal(noticeOf(newEpisodes(list, names, one.told, "me", now).news, EPISODE_TEXTS.en), null);
    list.items.tt2 = [v("tt2:4:1")];
    list.items.tt1.push(v("tt1:1:4"));
    const two = noticeOf(newEpisodes(list, names, one.told, "me", now).news, EPISODE_TEXTS.en);
    assert.deepEqual([two.title, two.body, two.hash], ["2 new episodes", "One, Two", "#/"]);
    assert.equal(newEpisodes(list, names, one.told, "someone else", now).news.length, 0);
    assert.equal(newEpisodes(undefined, names, one.told, "me", now).news.length, 0);
});

test("what the page sends to the main process is checked", () => {
    assert.ok(safeNotice({ title: "One", body: "x", hash: "#/detail/series/tt1" }));
    for (const hash of ["https://evil.example", "#/player/x", "javascript:1", "#/detail/series/a/../../b", undefined]) assert.equal(safeNotice({ title: "One", body: "x", hash }), null);
    assert.equal(safeNotice({ title: "", hash: "#/" }), null);
    assert.equal(safeNotice(null), null);
    assert.equal(safeNotice({ title: "a".repeat(999), body: "", hash: "#/" }).title.length, 120);
    assert.equal(pngOf(new Uint8Array([0x4d, 0x5a, 0, 0, 0, 0, 0, 0, 0])), null);
    assert.equal(pngOf("x"), null);
    assert.ok(pngOf(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])));
});

test("every language has every text", () => {
    for (const all of [EPISODE_TEXTS, RECAP_TEXTS]) for (const lang of LANGS) {
        assert.deepEqual(Object.keys(all[lang]), Object.keys(all.en));
        for (const [k, text] of Object.entries(all[lang])) {
            assert.ok(text.trim(), `${lang} ${k}`);
            assert.deepEqual([...new Set(text.match(/\{\w+\}/g) ?? [])].sort(), [...new Set(all.en[k].match(/\{\w+\}/g) ?? [])].sort(), `${lang} ${k}`);
        }
    }
});
