// SPDX-License-Identifier: GPL-3.0-only
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const dist = path.resolve(__dirname, "../../dist");
const { SegmentFinder, pickSegments, sourceOf } = require(path.join(dist, "skip/segments.js"));
const { Skipper } = require(path.join(dist, "skip/skipper.js"));
const { SKIP_TEXTS } = require(path.join(dist, "skip/texts.js"));
const { LANGS } = require(path.join(dist, "discord-card/texts.js"));

// Answers captured from the real services on 2026-12-28 (from StremioRPC's tests)
function finder(calls = []) {
    return new SegmentFinder(async (raw) => {
        const url = new URL(raw);
        const q = url.searchParams;
        calls.push(raw);
        if (url.host === "api.theintrodb.org" && q.get("imdb_id") === "tt0903747" && q.get("season") === "2") {
            return Response.json({ tmdb_id: 1396, type: "tv", intro: [{ start_ms: 121000, end_ms: 331126 }], credits: [{ start_ms: 2748809, end_ms: null }] });
        }
        // On 2026-12-31, without season and episode
        if (url.host === "api.theintrodb.org" && q.get("imdb_id") === "tt0848228" && !q.has("season")) return Response.json({ tvdb_id: 31, type: "movie", intro: [{ start_ms: null, end_ms: 27000 }], credits: [{ start_ms: 7991227, end_ms: null }] });
        if (url.pathname.endsWith("/anime/7442/mappings")) return Response.json({ data: [{ attributes: { externalSite: "myanimelist/anime", externalId: "16498" } }] });
        if (url.pathname.endsWith("/skip-times/16498/1") && q.getAll("types[]").length === 5) {
            return Response.json({ found: true, results: [
                { interval: { startTime: 47.365, endTime: 137.365 }, skipType: "op", episodeLength: 1540.061 },
                { interval: { startTime: 100, endTime: 190 }, skipType: "op", episodeLength: 1446 },
                { interval: { startTime: 1342.795, endTime: 1430.616 }, skipType: "ed", episodeLength: 1446.9973 },
                { interval: { startTime: 75, endTime: 135 }, skipType: "mixed-op", episodeLength: 1420 },
            ] });
        }
        if (q.get("season") === "9") return new Response("", { status: 500 });
        return new Response("", { status: 404 });
    }, "test");
}

test("credits of a movie: the moment, and nothing for a movie that is not there", async () => {
    const calls = [], f = finder(calls);
    assert.deepEqual(await f.movie("tt0848228"), [{ type: "credits", start: 7_991_227, end: 0 }]);
    assert.deepEqual(await f.movie("tt5"), []);
    for (const bad of ["", "kitsu:1", "tt1&x=2"]) assert.deepEqual(await f.movie(bad), []);
    assert.equal(calls.length, 2);
});

test("marks of a movie: the credits, and the scene where it can be told", () => {
    const Module = require("node:module"), load = Module._load;
    Module._load = function (request, ...rest) { return request === "electron" ? { ipcRenderer: { on() {}, sendSync() {} }, contextBridge: {}, webFrame: {} } : load.call(this, request, ...rest); };
    const { movieMarks } = require(path.join(dist, "skip/marks.js"));
    Module._load = load;
    const credits = (...parts) => parts.map(([start, end]) => ({ type: "credits", start: start * 1000, end: end * 1000 }));
    const marks = (parts, duration, scenes) => movieMarks(credits(...parts), duration * 1000, scenes).map((m) => [m.type, m.start / 1000, m.end / 1000]);
    // Iron Man, as it is in the database: the scene is between the credits and the last logo
    assert.deepEqual(marks([[7039, 7512], [7546, 7561]], 7562, true), [["credits", 7039, 7512], ["scene", 7512, 7546], ["credits", 7546, 7561]]);
    assert.deepEqual(marks([[7991, 0]], 8580, true), [["credits", 7991, 8580]], "where the scene is, nobody says");
    assert.deepEqual(marks([[7000, 7400]], 7500, true), [["credits", 7000, 7400], ["scene", 7400, 7500]]);
    assert.deepEqual(marks([[7000, 7400]], 7500, false), [["credits", 7000, 7400]], "TMDB knows of no scene");
    assert.deepEqual(marks([[7000, 7490]], 7500, true), [["credits", 7000, 7490]], "only the logo is left");
    for (const [parts, duration] of [[[[7000, 7400]], 7000], [[[7000, 7400]], 7010], [[[7000, 7400]], 6900], [[[60, 90]], 7500], [[], 7500]]) assert.deepEqual(marks(parts, duration, true), [], "another cut");
});

test("skip lookup: series, anime, unknown episodes and failures", async () => {
    const calls = [];
    const f = finder(calls);
    const bb = { id: "tt0903747", season: 2, episode: 3, durationMs: 2_820_000 };
    assert.deepEqual(await f.find(bb), [{ type: "intro", start: 121000, end: 331126 }, { type: "credits", start: 2748809, end: 0 }]);
    await f.find(bb);
    assert.equal(calls.length, 1); // cached
    const anime = await f.find({ id: "kitsu:7442", season: 1, episode: 1, durationMs: 1_447_000 });
    assert.deepEqual(anime.map((s) => [s.type, s.start]), [["intro", 100_000], ["credits", 1_342_795]]); // closest version, no mixed-op
    assert.deepEqual(await f.find({ id: "tt1", season: 1, episode: 1, durationMs: 0 }), []);
    const n = calls.length;
    const failing = { id: "tt1", season: 9, episode: 1, durationMs: 0 };
    assert.deepEqual(await f.find(failing), []);
    assert.deepEqual(await f.find(failing), []);
    assert.equal(calls.length, n + 2); // a failure is not remembered
    for (const e of [{ id: "tt1", season: 0, episode: 1 }, { id: "tt1", season: 1, episode: 0 }, { id: "anidb:1", season: 1, episode: 1 }, { id: "kitsu:../x", season: 1, episode: 1 }]) {
        assert.equal(sourceOf(e), null, JSON.stringify(e));
    }
});

test("skip lookup: impossible times are dropped", () => {
    const s = (type, start, end, length) => ({ type, start, end, length });
    assert.deepEqual(pickSegments([s("intro", -5, 10), s("intro", 10, 5), s("intro", 1, 0), s("recap", 0, 3_000_000), s("credits", 9_000_000, 0), s("intro", NaN, 5), s("intro", 0, Infinity)], 2_800_000), []);
    assert.deepEqual(pickSegments([s("intro", 1, 90_000, 1_500_000)], 1_300_000), []); // another cut of the episode
});

const RECAP = { type: "recap", start: 0, end: 30_000 };
const INTRO = { type: "intro", start: 30_000, end: 90_000 };
const CREDITS = { type: "credits", start: 1_000_000, end: 0 };
const DURATION = 1_200_000;

/** A player that obeys seeks (unless `deaf`) and ticks twice a second. */
function play(segments, rules = {}) {
    const p = { t: 0, now: 0, seeks: [], paused: false, deaf: false, button: null, rules: { mode: "auto", othersHaveButtons: false, ...rules } };
    p.s = new Skipper(segments, (ms) => { p.seeks.push(ms); if (!p.deaf) p.t = ms; });
    p.run = (seconds) => {
        for (let i = 0; i < seconds * 2; i++) {
            p.now += 500;
            if (!p.paused) p.t += 500;
            p.button = p.s.tick(p.t, DURATION, p.paused, p.now, p.rules);
        }
        return p.button;
    };
    return p;
}

test("auto: going back after recap and intro returns to the recap, and both can be watched", () => {
    const p = play([RECAP, INTRO]);
    p.run(4);
    const { to } = p.button;
    assert.ok(to < 2000, String(to));
    p.s.press(p.now);
    assert.equal(p.t, to);
    p.run(100);
    assert.deepEqual(p.seeks, [30_000, 90_000, to]); // nothing is skipped again
});

test("auto: far apart, each one has its own way back", () => {
    const p = play([RECAP, { type: "intro", start: 60_000, end: 90_000 }]);
    p.run(35);
    assert.deepEqual([p.button.kind, p.button.type, Boolean(p.button.chain)], ["undo", "intro", false]);
    assert.ok(p.button.to >= 60_000);
});

test("auto: recap and intro in a row, once, and credits only by button", () => {
    const p = play([RECAP, INTRO, CREDITS]);
    p.run(4);
    assert.deepEqual(p.seeks, [30_000, 90_000]);
    assert.deepEqual([p.button.kind, p.button.type, p.button.chain], ["undo", "recap", true]);
    assert.equal(p.run(10), null); // the way back goes away
    p.t = 1_000_000;
    assert.deepEqual(p.run(1), { kind: "skip", type: "credits", to: DURATION });
    assert.equal(p.seeks.length, 2);
});

test("auto: going back plays the intro instead of skipping it again", () => {
    const p = play([INTRO]);
    p.run(29);
    assert.equal(p.seeks.length, 0);
    p.run(3);
    assert.deepEqual(p.seeks, [90_000]);
    p.s.press(p.now);
    assert.ok(p.t >= 29_500 && p.t <= 31_000, `back at ${p.t}`);
    p.run(5);
    assert.equal(p.seeks.length, 2);
    assert.equal(p.button.kind, "skip");
});

test("auto: going back at once, before the player reports the new position", () => {
    const p = play([INTRO]);
    p.run(30);
    assert.equal(p.seeks.length, 1);
    p.s.press(p.now);
    p.run(2);
    assert.equal(p.button?.kind, "skip");
    assert.equal(p.seeks.length, 2);
});

test("auto: someone who seeks into the intro gets the button, not a jump", () => {
    const p = play([INTRO]);
    p.run(5);
    p.t = 45_000;
    assert.deepEqual(p.run(1), { kind: "skip", type: "intro", to: 90_000 });
    assert.equal(p.seeks.length, 0);
    assert.equal(p.run(16), null); // gone after 15 s
});

test("auto: nothing before the video really runs, and lost seeks are retried a few times", () => {
    const p = play([RECAP]);
    p.paused = true;
    p.run(5);
    assert.equal(p.seeks.length, 0);
    p.paused = false;
    p.deaf = true;
    p.run(20);
    assert.equal(p.seeks.length, 4);
});

test("a seek by the user right after a skip is respected", () => {
    const p = play([INTRO, CREDITS]);
    p.run(30);
    assert.equal(p.seeks.length, 1);
    p.t = 1_000_000; // before the player reported the end of the intro
    assert.equal(p.run(10).type, "credits");
    assert.equal(p.seeks.length, 1);
});

test("button and off modes, and staying out of the way of plugins", () => {
    let p = play([INTRO], { mode: "button" });
    p.t = 29_000;
    assert.equal(p.run(3).kind, "skip");
    assert.equal(p.seeks.length, 0);
    p.s.press(p.now);
    assert.deepEqual(p.seeks, [90_000]);
    p = play([INTRO], { mode: "button", othersHaveButtons: true });
    assert.equal(p.run(40), null);
    p = play([INTRO], { othersHaveButtons: true });
    p.run(31);
    assert.deepEqual(p.seeks, [90_000]); // still automatic: those plugins only have buttons
    p = play([INTRO], { mode: "off" });
    assert.equal(p.run(60), null);
    assert.equal(p.seeks.length, 0);
});

test("skip texts: complete in every language", () => {
    for (const lang of LANGS) {
        assert.deepEqual(Object.keys(SKIP_TEXTS[lang]), Object.keys(SKIP_TEXTS.en), lang);
        for (const v of Object.values(SKIP_TEXTS[lang])) assert.ok(typeof v === "string" ? v.trim() : ["intro", "recap", "credits", "scene"].every((k) => v[k].trim()));
    }
});
