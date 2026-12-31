// SPDX-License-Identifier: GPL-3.0-only
const test = require("node:test");
const assert = require("node:assert/strict");
const { episodeOf, watchingInfo, titleInfo } = require("../../dist/look/info.js");
const { parseLook, DEFAULT_LOOK } = require("../../dist/look/settings.js");
const tx = { left: "faltam {n} min", season: "T", episode: "E" };

test("episode from the video ID", () => {
    assert.deepEqual(episodeOf("tt0903747:2:3"), { season: 2, episode: 3 });
    assert.deepEqual(episodeOf("kitsu:7442:5"), { season: 0, episode: 5 });
    for (const id of ["tt0903747", "kitsu:7442", "https://x/y:1", "", null, undefined, "tt1:a:b"]) assert.equal(episodeOf(id), null, String(id));
});
test("line of Continue Watching", () => {
    const state = { timeOffset: 30 * 60_000, duration: 52 * 60_000 };
    assert.equal(watchingInfo({ type: "series", state: { ...state, videoId: "tt1:2:3" } }, tx), "T2 E3, faltam 22 min");
    assert.equal(watchingInfo({ type: "series", state: { ...state, video_id: "kitsu:1:5" } }, tx), "E5, faltam 22 min");
    assert.equal(watchingInfo({ type: "movie", state: { ...state, videoId: "tt1" } }, tx), "faltam 22 min");
    assert.equal(watchingInfo({ type: "series", state: { videoId: "tt1:1:1", timeOffset: 0, duration: 0 } }, tx), "T1 E1"); // next episode, not started
    assert.equal(watchingInfo({ type: "movie", state: { timeOffset: 10, duration: 5 } }, tx), "");
    assert.equal(watchingInfo(undefined, tx), "");
});
test("line of the other rows", () => {
    assert.equal(titleInfo({ releaseInfo: "2008–2013", imdbRating: "9.5" }), "2008–2013  ★ 9.5");
    assert.equal(titleInfo({ releaseInfo: "2024–", links: [{ category: "imdb", name: "7.7" }] }), "2024  ★ 7.7");
    assert.equal(titleInfo({ releaseInfo: null, links: [{ category: "imdb", name: "N/A" }] }), "");
});
test("saved choices: damaged or partial data falls back to the defaults", () => {
    for (const raw of [null, "", "{", "3", "null", '{"topMenu":"yes"}']) assert.deepEqual(parseLook(raw), DEFAULT_LOOK);
    assert.deepEqual(parseLook('{"topMenu":true,"wideCovers":false}'), { wideCovers: false, coverInfo: true, topMenu: true, sources: true });
    assert.equal(DEFAULT_LOOK.topMenu, false);
});
