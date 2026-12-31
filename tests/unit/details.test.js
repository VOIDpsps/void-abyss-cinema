// SPDX-License-Identifier: GPL-3.0-only
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const dist = path.resolve(__dirname, "../../dist");
const { Tmdb, parseTitle, validKey } = require(path.join(dist, "details/tmdb.js"));
const { DETAILS_TEXTS } = require(path.join(dist, "details/texts.js"));
const { LANGS } = require(path.join(dist, "discord-card/texts.js"));

const KEY = "0123456789abcdef0123456789abcdef";
const TOKEN = `eyJ${"a".repeat(40)}.${"b".repeat(200)}.${"c".repeat(43)}`;

function api(calls, answers) {
    return async (url, init) => {
        calls.push({ url: new URL(url), headers: init.headers });
        const found = answers[new URL(url).pathname];
        return found === undefined ? new Response("{}", { status: 404 }) : typeof found === "number" ? new Response("{}", { status: found }) : Response.json(found);
    };
}
const ANSWERS = {
    "/3/configuration": {},
    "/3/find/tt0903747": { movie_results: [], tv_results: [{ id: 1396 }] },
    "/3/tv/1396": { overview: "Um professor\n de química.", aggregate_credits: { cast: [{ name: "Ana", roles: [{ character: "Bia" }], profile_path: "/abcde1.jpg" }] }, recommendations: { results: [{ id: 5, media_type: "tv", name: "Outra", first_air_date: "2015-02-08", poster_path: "/fghij2.jpg" }] } },
    "/3/tv/5/external_ids": { imdb_id: "tt3032476" },
    "/3/movie/6/external_ids": { imdb_id: null },
};

test("TMDB: a series by its IMDb ID, once, in the language of the person", async () => {
    const calls = [];
    const t = new Tmdb(api(calls, ANSWERS));
    assert.equal(await t.find("series", "tt0903747", "pt-BR"), null); // no key: nothing is asked
    assert.equal(calls.length, 0);
    t.setKey(KEY);
    const d = await t.find("series", "tt0903747", "pt-BR");
    assert.deepEqual(d, {
        overview: "Um professor de química.",
        cast: [{ name: "Ana", role: "Bia", photo: "https://image.tmdb.org/t/p/w185/abcde1.jpg" }],
        similar: [{ tmdb: 5, kind: "series", name: "Outra", year: "2015", poster: "https://image.tmdb.org/t/p/w185/fghij2.jpg" }],
        scenes: "",
    });
    assert.equal(calls[1].url.searchParams.get("language"), "pt-BR");
    await t.find("series", "tt0903747", "pt-BR");
    assert.equal(calls.length, 2);
    assert.equal(await t.imdbOf("series", 5), "tt3032476");
    assert.equal(await t.imdbOf("movie", 6), null);
    for (const [kind, id] of [["movie", "kitsu:1"], ["tv", "tt1"], ["series", "tt1/../x"], ["series", null]]) assert.equal(await t.find(kind, id, "en"), null);
});

test("TMDB: failures are not remembered, and refused keys are told apart from no connection", async () => {
    const answers = { ...ANSWERS, "/3/find/tt0903747": 500 };
    const t = new Tmdb(api([], answers));
    t.setKey(KEY);
    await assert.rejects(t.find("series", "tt0903747", "en"));
    answers["/3/find/tt0903747"] = ANSWERS["/3/find/tt0903747"];
    assert.ok(await t.find("series", "tt0903747", "en"));
    assert.equal(await t.check(KEY), true);
    answers["/3/configuration"] = 401;
    assert.equal(await t.check(KEY), false);
    assert.equal(await new Tmdb(async () => { throw new Error("offline"); }).check(KEY), null);
});

test("TMDB: the long key goes in a header, never in the address", async () => {
    const calls = [];
    const t = new Tmdb(api(calls, ANSWERS));
    assert.equal(await t.check(TOKEN), true);
    assert.equal(calls[0].headers.Authorization, `Bearer ${TOKEN}`);
    assert.ok(!calls[0].url.href.includes("eyJ"));
    for (const bad of ["", "abc", `${KEY}0`, `${KEY} `, "eyJ.a.b", null, {}, `${KEY.slice(1)}&`]) assert.equal(validKey(bad), false, String(bad));
});

test("TMDB: hostile or missing data", () => {
    assert.deepEqual(parseTitle(null), { overview: "", cast: [], similar: [], scenes: "" });
    const d = parseTitle({
        overview: 5,
        credits: { cast: [{ name: "X", character: null, profile_path: "https://evil.example/a.jpg" }, { name: "" }, null] },
        recommendations: { results: [{ id: -1, media_type: "tv", name: "a", poster_path: "/abcde1.jpg" }, { id: 3, media_type: "person", name: "b", poster_path: "/abcde1.jpg" }, { id: 4, media_type: "movie", title: "c", adult: true, poster_path: "/abcde1.jpg" }, { id: 5, media_type: "movie", title: "d", poster_path: "/../x.jpg" }] },
    });
    assert.deepEqual(d, { overview: "", cast: [{ name: "X", role: "", photo: "" }], similar: [], scenes: "" });
});

test("details texts: complete in every language", () => {
    const keys = Object.keys(DETAILS_TEXTS.en).sort();
    for (const l of LANGS) {
        assert.deepEqual(Object.keys(DETAILS_TEXTS[l]).sort(), keys);
        for (const v of Object.values(DETAILS_TEXTS[l])) assert.ok(typeof v === "string" ? v.trim() : ["after", "during", "both", "none"].every((k) => v[k].trim()));
    }
});

test("TMDB: scenes with the credits, and silence about a movie that nobody described", () => {
    const scenes = (...ids) => parseTitle({ keywords: { keywords: ids.map((id) => ({ id, name: "x" })) } }).scenes;
    assert.equal(scenes(1, 179430), "after");
    assert.equal(scenes(179431), "during");
    assert.equal(scenes(179430, 179431), "both");
    assert.equal(scenes(1, 2, 3), "none");
    assert.equal(scenes(1, 2), "");
    assert.equal(parseTitle({ keywords: { results: [{ id: 179430 }] } }).scenes, "", "a series");
});

test("credits: when to tell, and the moment of the scene when it is known", () => {
    const Module = require("node:module"), load = Module._load;
    Module._load = function (request, ...rest) { return request === "electron" ? { ipcRenderer: { on() {}, sendSync() {} }, contextBridge: {}, webFrame: {} } : load.call(this, request, ...rest); };
    const { noticeAt, noticeText } = require(path.join(dist, "details/credits.js"));
    Module._load = load;
    const hours = 2 * 3600_000, credits = { type: "credits", start: 6_600_000, end: 7_100_000 }, scene = { type: "scene", start: 7_546_500, end: 7_580_000 };
    assert.equal(noticeAt([credits], hours), 6_600_000);
    assert.equal(noticeAt([], hours), hours - 4 * 60_000);
    assert.equal(noticeText("after", [credits, scene], "Stay"), "Stay (2:05:46)");
    assert.equal(noticeText("after", [credits], "Stay"), "Stay");
    assert.equal(noticeText("none", [credits, scene], "No known scene"), "No known scene");
});
