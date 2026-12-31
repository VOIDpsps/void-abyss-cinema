// SPDX-License-Identifier: GPL-3.0-only
// Tests of src/discord-card, most of them ported from StremioRPC's Go tests.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");

const load = (name) => require(path.resolve(__dirname, "../../dist/discord-card", `${name}.js`));
const { EMPTY_STATE, IMAGES, Tracker, clock, menuCard, parseRuntime, playerCard, sanitizeState } = load("card");
const { DiscordClient, FrameReader, RATE_WINDOW_MS, discordPaths } = load("discord");
const { playerRoute, readPlayer } = load("playerState");
const { Remote } = load("remote");
const { CardService } = load("service");
const { normalizeSettings, parseSettings } = load("settings");
const { CARD_TEXTS, LANGS, UI_TEXTS, resolveLang } = load("texts");
const { Cinemeta, fetchJson } = load("web");

const NOW = Date.UTC(2026, 11, 29, 3);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, label, ms = 5000) {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(10)) {
        const v = await fn();
        if (v) return v;
    }
    throw new Error(`timed out: ${label}`);
}

const episode = (over = {}) => ({
    ...EMPTY_STATE, route: "player", type: "series", id: "tt0903747", videoId: "tt0903747:2:3", name: "Breaking Bad",
    poster: "https://images.metahub.space/poster/small/tt0903747/img", year: "2008–2013",
    season: 2, episode: 3, episodeName: "Bit by a Dead Bee", seasonEpisodes: 13, timeMs: 60_000, durationMs: 2_820_000, ...over,
});
const movie = (over = {}) => ({
    ...EMPTY_STATE, route: "player", type: "movie", id: "tt36983905", videoId: "tt36983905", name: "The Uprising", year: "2026",
    timeMs: 60_000, durationMs: 9_540_000, ...over,
});
const ctx = (cfg = {}, over = {}) => ({ cfg: normalizeSettings(cfg), lang: "pt-BR", tracker: new Tracker(NOW - 1_800_000), now: NOW, ...over });

// --- Card ---------------------------------------------------------------------------------------

test("card: episode name, 3 of 13, links, buttons, badge and progress bar", () => {
    assert.deepEqual(playerCard(episode(), ctx()), {
        type: 3,
        status_display_type: 2,
        details: "Breaking Bad",
        state: "T2:E3 · Bit by a Dead Bee",
        instance: false,
        party: { id: "stremio:tt0903747:2:3", size: [3, 13] },
        timestamps: { start: NOW - 60_000, end: NOW - 60_000 + 2_820_000 },
        details_url: "https://www.imdb.com/title/tt0903747/",
        state_url: "https://web.stremio.com/#/detail/series/tt0903747/tt0903747%3A2%3A3",
        assets: {
            large_image: "https://images.metahub.space/poster/small/tt0903747/img",
            large_text: "Breaking Bad (2008–2013)",
            large_url: "https://web.stremio.com/#/detail/series/tt0903747/tt0903747%3A2%3A3",
            small_image: IMAGES.playing,
            small_text: "Assistindo",
        },
        buttons: [
            { label: "Mais detalhes", url: "https://www.imdb.com/title/tt0903747/" },
            { label: "Assistir no Stremio", url: "https://web.stremio.com/#/detail/series/tt0903747/tt0903747%3A2%3A3" },
        ],
    });
});

test("card: anime links to its own site", () => {
    const a = playerCard(episode({ id: "kitsu:7442", videoId: "kitsu:7442:5", season: 0, episode: 5, seasonEpisodes: 0, episodeName: "Fumble" }), ctx());
    assert.equal(a.state, "Ep. 5 · Fumble");
    assert.deepEqual(a.buttons[0], { label: "Ver no Kitsu", url: "https://kitsu.app/anime/7442" });
    assert.equal(a.party, undefined);
});

test("card: paused position as text, with a clock that counts the pause", () => {
    const c = ctx();
    const paused = movie({ timeMs: 2_660_000, paused: true });
    const a = playerCard(paused, c);
    assert.equal(a.state, "Pausado em 44:20 de 2:39:00 · 2026");
    assert.deepEqual(a.timestamps, { start: NOW });
    assert.equal(a.assets.small_image, IMAGES.paused);
    // Nothing changes while paused, so nothing is sent again
    assert.deepEqual(playerCard(paused, { ...c, now: NOW + 600_000 }), a);
    // Paused again later: the clock starts over
    playerCard(movie({ timeMs: 2_660_000 }), { ...c, now: NOW + 700_000 });
    assert.deepEqual(playerCard(paused, { ...c, now: NOW + 800_000 }).timestamps, { start: NOW + 800_000 });

    assert.match(playerCard(episode({ timeMs: 2_660_000, paused: true }), ctx()).state, /^Pausado em 44:20 de 47:00 · T2:E3/);
    assert.equal(playerCard(movie({ paused: true, timeMs: 60_000, durationMs: 0 }), ctx()).state, "Pausado em 1:00 · 2026");
    assert.equal(playerCard(movie({ paused: true, timeMs: 0 }), ctx()).state, "Pausado · 2026");
});

test("card: the start only moves on a seek, and pausing re-anchors it", () => {
    const c = ctx();
    const start = (s, now) => playerCard(s, { ...c, now }).timestamps.start;
    const first = start(movie(), NOW);
    assert.equal(start(movie({ timeMs: 66_500 }), NOW + 5000), first); // 1.5 s of drift
    assert.equal(start(movie({ timeMs: 300_000 }), NOW + 10_000), NOW + 10_000 - 300_000);
});

test("card: duration falls back to the longest seen, then to the catalog", () => {
    for (const [text, min] of Object.entries({ "121 min": 121, "2h 1min": 121, "2h": 120, "45m": 45, "1 h 30 min": 90, "95": 95, "": 0, "N/A": 0, "abc min": 0, "30h": 0 })) {
        assert.equal(parseRuntime(text) / 60_000, min, text);
    }
    const c = ctx();
    const span = (over) => { const t = playerCard(movie({ runtime: "121 min", ...over }), c).timestamps; return t.end - t.start; };
    assert.equal(span({ durationMs: 0 }), 121 * 60_000);
    assert.equal(span({ durationMs: 7_000_000 }), 7_000_000);
    assert.equal(span({ durationMs: 0 }), 7_000_000);
    const past = playerCard(movie({ durationMs: 0, runtime: "10 min", timeMs: 1_200_000 }), ctx()).timestamps;
    assert.equal(past.end, undefined); // never a finished bar
    assert.equal(playerCard(movie({ loading: true }), ctx()).timestamps, undefined);
    assert.equal(clock(2_660_000), "44:20");
    assert.equal(clock(9_540_000), "2:39:00");
});

test("privacy: nothing identifying, playing or paused", () => {
    for (const cfg of [{ privacy: true }, { blocklist: ["tt0903747"] }, { blocklist: ["breaking"] }, { hideTypes: ["series"] }]) {
        for (const paused of [false, true]) {
            const a = playerCard(episode({ paused }), ctx(cfg));
            const json = JSON.stringify(a);
            assert.equal(a.details, "Assistindo algo no Stremio");
            assert.doesNotMatch(json, /Breaking|tt0903747|imdb|Bee|metahub|1:00/);
            assert.deepEqual(a.timestamps, { start: NOW - 1_800_000 });
        }
        const detail = { ...EMPTY_STATE, route: "detail", type: "series", id: "tt0903747", name: "Breaking Bad" };
        assert.doesNotMatch(JSON.stringify(menuCard(detail, ctx(cfg))), /Breaking|tt0903747/);
    }
    assert.equal(playerCard(episode(), ctx({ blocklist: ["breaking"], blockMode: "hide" })), null);
    // Privacy mode wins over "hide"
    assert.equal(playerCard(episode(), ctx({ privacy: true, blocklist: ["breaking"], blockMode: "hide" })).details, "Assistindo algo no Stremio");
});

test("privacy: blocklist matches ids exactly and titles by part", () => {
    const shown = (id, name) => playerCard(movie({ id, name }), ctx({ blocklist: ["tt1234567", "kitsu:99", "Office"] })).details === name;
    assert.equal(shown("tt1234567", "A title"), false);
    assert.equal(shown("tt12345678", "A title"), true);
    assert.equal(shown("kitsu:99", "A title"), false);
    assert.equal(shown("kitsu:990", "A title"), true);
    assert.equal(shown("tt1", "The Office"), false);
    assert.equal(shown("tt2", "Lost"), true);
});

test("menu: details page, clock and show-in-menu", () => {
    const c = ctx();
    const a = menuCard(EMPTY_STATE, c);
    assert.equal(a.details, "Navegando no catálogo");
    assert.equal(a.timestamps.start, NOW - 1_800_000);
    playerCard(movie(), c);
    assert.equal(menuCard(EMPTY_STATE, { ...c, now: NOW + 5000 }).timestamps.start, NOW + 5000); // since the player was left
    const d = menuCard({ ...EMPTY_STATE, route: "detail", type: "movie", id: "tt0133093", name: "The Matrix" }, c);
    assert.deepEqual([d.details, d.state, d.assets.small_image], ["Vendo detalhes", "The Matrix", IMAGES.menu]);
    assert.equal(menuCard(EMPTY_STATE, ctx({ showInMenu: false })), null);
});

test("sanitize: hostile titles, links and numbers", () => {
    const s = sanitizeState({
        route: "../x", type: "movie<", id: "tt1/../../evil", videoId: "a b", name: "A\u202Eevil\n\u200Bname{episode}", poster: "http://x/y.png",
        season: -1, episode: 1.5, timeMs: NaN, durationMs: Infinity, paused: "yes",
    });
    assert.deepEqual(s, { ...EMPTY_STATE, name: "Aevil name{episode}" });
    assert.equal(sanitizeState({ poster: "https://user:pw@host/a.png" }).poster, "");
    assert.equal(sanitizeState({ poster: `https://h/${"a".repeat(300)}` }).poster, "");
    assert.deepEqual(sanitizeState(null), EMPTY_STATE);
    // Values are never expanded as templates
    assert.equal(playerCard(episode({ episodeName: "{site}{season}" }), ctx()).state, "T2:E3 · {site}{season}");
    // Discord's limits
    const long = playerCard(episode({ name: "x".repeat(400), episodeName: "é".repeat(400) }), ctx());
    assert.equal([...long.details].length, 128);
    assert.equal([...long.state].length, 128);
    assert.ok(playerCard(movie({ name: "Q" }), ctx()).details.length >= 2);
    assert.doesNotThrow(() => playerCard(movie({ id: "constructor:1" }), ctx({ blocklist: ["constructor:1"] })));
});

test("languages: complete, valid buttons, and following the system", () => {
    for (const table of [CARD_TEXTS, UI_TEXTS]) {
        for (const lang of LANGS) {
            assert.deepEqual(Object.keys(table[lang]), Object.keys(table.en), lang);
            for (const [k, v] of Object.entries(table[lang])) {
                assert.ok(v.trim(), `${lang}.${k}`);
                const holes = (s) => (s.match(/\{\w+\}/g) ?? []).sort();
                assert.deepEqual(holes(v), holes(table.en[k]), `${lang}.${k}`);
            }
        }
    }
    for (const lang of LANGS) {
        const a = playerCard(episode({ id: "mal:1" }), ctx({}, { lang }));
        for (const b of a.buttons) assert.ok(b.label.length <= 32 && !b.label.includes("…"), `${lang}: ${b.label}`);
    }
    for (const [tag, want] of Object.entries({ "pt-PT": "pt-BR", pt: "pt-BR", "en-US": "en", es_MX: "es", "ja-JP": "ja", "ko-KR": "en", "": "en" })) {
        assert.equal(resolveLang(tag), want, tag);
    }
});

test("settings: anything becomes valid settings", () => {
    const d = normalizeSettings({});
    assert.deepEqual(d, { language: "auto", privacy: false, blocklist: [], blockMode: "privacy", hideTypes: [], showInMenu: true, otherDevices: false });
    assert.deepEqual(parseSettings("{broken"), d);
    assert.deepEqual(parseSettings(null), d);
    assert.deepEqual(normalizeSettings({ language: "xx", blocklist: [" a ", "", 3, "a"], hideTypes: ["movie", "zzz"], blockMode: 1, otherDevices: "true" }),
        { ...d, blocklist: ["a"], hideTypes: ["movie"] });
});

// --- Reading the page ---------------------------------------------------------------------------

test("player state: core, address and the switch between episodes", () => {
    const hash = "#/player/abc/https%3A%2F%2Fa%2Fmanifest.json/https%3A%2F%2Fb%2Fmanifest.json/series/tt0903747/tt0903747%3A2%3A3";
    assert.deepEqual(playerRoute(hash), { type: "series", id: "tt0903747", videoId: "tt0903747:2:3" });
    const videos = [1, 2, 3].map((n) => ({ id: `tt0903747:2:${n}`, season: 2, episode: n, title: `E${n}` })).concat({ id: "x", season: 1, episode: 1, title: "other" });
    const raw = {
        selected: { metaRequest: { path: { type: "series", id: "tt0903747" } }, streamRequest: { path: { id: "tt0903747:2:3" } } },
        metaItem: { type: "Ready", content: { name: "Breaking Bad", poster: "https://p/x.png", releaseInfo: "2008", runtime: "47 min", videos } },
        libraryItem: { state: { timeOffset: 5000, duration: 2_820_000 } },
    };
    const { state, complete } = readPlayer(raw, hash);
    assert.equal(complete, true);
    assert.deepEqual([state.season, state.episode, state.episodeName, state.seasonEpisodes, state.year, state.loading], [2, 3, "E3", 3, "2008", true]);
    raw.selected.streamRequest.path.id = "tt0903747:2:2";
    assert.equal(readPlayer(raw, hash), null); // the core still holds the previous episode
    const bare = readPlayer({ error: "Core unavailable" }, hash);
    assert.deepEqual([bare.complete, bare.state.id, bare.state.videoId], [false, "tt0903747", "tt0903747:2:3"]);
    assert.equal(readPlayer({ metaItem: { type: "Loading" } }, hash).complete, false);
});

test("Cinemeta fills what the library does not say, once", async () => {
    let calls = 0;
    let ready = 0;
    const c = new Cinemeta(async (url) => {
        calls++;
        assert.equal(url, "https://v3-cinemeta.strem.io/meta/series/tt0903747.json");
        return Response.json({ meta: { name: "Breaking Bad", poster: "https://p/x.png", videos: [
            { id: "tt0903747:2:3", name: "Bee", season: 2, episode: 3 }, { id: "a", season: 2, episode: 4 }, { id: "b", season: 1, episode: 1 },
        ] } });
    }, () => ready++);
    const bare = { ...EMPTY_STATE, route: "player", type: "series", id: "tt0903747", videoId: "tt0903747:2:3" };
    assert.deepEqual([c.enrich(bare).season, c.enrich(bare).episode], [2, 3]); // from the id meanwhile
    await until(() => ready, "lookup");
    const s = c.enrich(bare);
    assert.deepEqual([s.name, s.episodeName, s.seasonEpisodes, calls], ["Breaking Bad", "Bee", 2, 1]);
    c.enrich({ ...bare, id: "kitsu:1" });
    assert.equal(calls, 1);
});

// --- Discord ------------------------------------------------------------------------------------

/** A Discord that speaks the real protocol over a socket. */
function fakeDiscord(t) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dc-"));
    const sock = process.platform === "win32" ? `\\\\?\\pipe\\${path.basename(dir)}` : path.join(dir, "discord-ipc-0");
    const d = { sock, cards: [], handshakes: [], pongs: 0, mode: "ok", clients: new Set() };
    const frame = (op, o) => { const b = Buffer.from(JSON.stringify(o)); const h = Buffer.alloc(8); h.writeUInt32LE(op, 0); h.writeUInt32LE(b.length, 4); return Buffer.concat([h, b]); };
    d.frame = frame;
    d.listen = () => new Promise((resolve) => {
        d.server = net.createServer((s) => {
            d.clients.add(s);
            s.on("close", () => d.clients.delete(s));
            s.on("error", () => {});
            const reader = new FrameReader();
            s.on("data", (chunk) => {
                for (const { op, body } of reader.push(chunk)) {
                    if (op === 0) { d.handshakes.push(body); s.write(frame(1, { cmd: "DISPATCH", evt: "READY", data: { user: {} } })); continue; }
                    if (op === 4) { d.pongs++; continue; }
                    if (op !== 1) continue;
                    d.cards.push({ at: Date.now(), activity: body.args.activity ?? null, pid: body.args.pid });
                    const ok = frame(1, { cmd: body.cmd, evt: null, data: {}, nonce: body.nonce });
                    if (d.mode === "silent") continue;
                    if (d.mode === "refuse-new" && body.args.activity?.party) s.write(frame(1, { evt: "ERROR", data: { message: "bad party" }, nonce: body.nonce }));
                    else if (d.mode === "joined") s.write(Buffer.concat([frame(1, { evt: "X", nonce: "other" }), frame(3, { ping: 1 }), ok]));
                    else if (d.mode === "split") { s.write(ok.subarray(0, 5)); setTimeout(() => s.write(ok.subarray(5)), 20); }
                    else s.write(ok);
                }
            });
        }).listen(sock, resolve);
    });
    d.stop = () => new Promise((resolve) => { for (const c of d.clients) c.destroy(); d.server.close(resolve); });
    t.after(async () => { if (d.server.listening) await d.stop(); fs.rmSync(dir, { recursive: true, force: true }); });
    return d;
}
const client = (t, d, over = {}) => {
    const logs = [];
    const c = new DiscordClient({ clientId: "42", paths: () => [d.sock], retryMs: 50, reconnectMs: 20, replyTimeoutMs: 200, log: (_l, m) => logs.push(m), ...over });
    t.after(() => c.close());
    return Object.assign(c, { logs });
};
const card = (n, over = {}) => ({ type: 3, instance: false, details: `card ${n}`, ...over });

test("discord: joined, split and unrelated messages do not stall it", async (t) => {
    const d = fakeDiscord(t);
    await d.listen();
    const c = client(t, d);
    d.mode = "joined";
    c.set(card(1));
    await until(() => d.cards.length === 1, "card 1");
    d.mode = "split";
    c.set(card(2));
    await until(() => d.cards.length === 2, "card 2");
    d.mode = "ok";
    c.set(card(3));
    await until(() => d.cards.length === 3, "card 3");
    c.set(card(3));
    c.set(null);
    await until(() => d.cards.length === 4, "clear");
    assert.deepEqual(d.cards.map((x) => x.activity?.details ?? null), ["card 1", "card 2", "card 3", null]);
    assert.deepEqual(d.handshakes, [{ v: 1, client_id: "42" }]);
    assert.equal(d.pongs, 1);
    assert.equal(d.cards[0].pid, process.pid);
});

test("discord: at most 5 updates every 20 s, and the last one is never lost", async (t) => {
    const d = fakeDiscord(t);
    await d.listen();
    const c = client(t, d);
    for (let i = 1; i <= 12; i++) {
        c.set(card(i));
        await sleep(15);
    }
    await sleep(300);
    assert.equal(d.cards.length, 5);
    c.sends = c.sends.map((x) => x - RATE_WINDOW_MS + 100); // the window is about to end
    c.set(card(12, { state: "last" }));
    await until(() => d.cards.length === 6, "held update");
    assert.equal(d.cards[5].activity.state, "last");
    // Closing and opening again does not get around the limit
    c.sends = Array(5).fill(Date.now());
    c.close();
    c.set(card(13));
    await sleep(200);
    assert.equal(d.cards.length, 6);
});

test("discord: starts later, restarts, and stops answering", async (t) => {
    const d = fakeDiscord(t);
    const c = client(t, d);
    c.set(card(1));
    await sleep(120);
    await d.listen();
    await until(() => d.cards.length === 1, "Discord opened later");
    await d.stop();
    await sleep(50);
    assert.equal(c.connected, false);
    await d.listen();
    await until(() => d.cards.length === 2, "same card after a restart");
    assert.equal(d.cards[1].activity.details, "card 1");
    d.mode = "silent";
    c.set(card(2));
    await until(() => d.cards.length === 3, "unanswered");
    d.mode = "ok";
    await until(() => d.cards.length === 4, "sent again on a new connection");
    assert.equal(d.cards[3].activity.details, "card 2");
    assert.ok(c.logs.length <= 8, c.logs.join("\n"));
});

test("discord: an old Discord that refuses new fields gets a simpler card", async (t) => {
    const d = fakeDiscord(t);
    await d.listen();
    d.mode = "refuse-new";
    const c = client(t, d);
    c.set(playerCard(episode(), ctx()));
    await until(() => d.cards.length === 2, "retry");
    const a = d.cards[1].activity;
    assert.deepEqual([a.party, a.details_url, a.state_url, a.assets.large_url], [undefined, undefined, undefined, undefined]);
    assert.equal(a.details, "Breaking Bad");
    assert.equal(a.buttons.length, 2);
    await sleep(100);
    assert.equal(d.cards.length, 2);
});

test("discord: closing while connecting or waiting leaves nothing behind", async (t) => {
    const d = fakeDiscord(t);
    await d.listen();
    const c = client(t, d);
    c.set(card(1));
    c.close();
    await sleep(100);
    assert.equal(d.cards.length, 0);
    d.mode = "silent";
    c.set(card(2));
    await until(() => d.cards.length === 1, "sent");
    c.close();
    await sleep(300);
    assert.equal(d.cards.length, 1);
    assert.equal(d.clients.size, 0);
    assert.throws(() => new FrameReader().push(Buffer.from([1, 0, 0, 0, 255, 255, 255, 255])), /invalid frame/);
    assert.equal(discordPaths("win32", {})[0], "\\\\?\\pipe\\discord-ipc-0");
});

// --- Other devices ------------------------------------------------------------------------------

const KEY = "SECRETSESSIONKEY123==";
function fakeAccount() {
    const api = { items: new Map(), expired: false, calls: 0 };
    api.fetch = async (url, init) => {
        api.calls++;
        const b = JSON.parse(init.body);
        assert.equal(init.redirect, "error");
        if (api.expired || b.authKey !== KEY || b.collection !== "libraryItem") return Response.json({ error: { message: `Session ${b.authKey} does not exist`, code: 1 } });
        if (url.endsWith("/datastoreMeta")) return Response.json({ result: [...api.items].map(([id, i]) => [id, i.at]) });
        assert.ok(url.endsWith("/datastoreGet"));
        return Response.json({ result: b.ids.map((id) => api.items.get(id).item) });
    };
    // Stores an item as a device would: lag = _mtime − lastWatched
    api.push = (id, type, video, at, lag, offset, duration) => {
        const iso = (t) => new Date(t).toISOString().replace("Z", "000000Z");
        api.items.set(id, { at, item: { _id: id, name: `Title ${id}`, type, poster: "https://example.com/p.jpg", _mtime: iso(at),
            state: { lastWatched: iso(at - lag), timeOffset: offset, duration, video_id: video } } });
    };
    return api;
}
function follow(api, over = {}) {
    const r = new Remote({ fetchImpl: api.fetch, onChange: () => {}, ...over });
    r.setKey(KEY); // not started: the tests decide when to poll
    r.at = async (now) => { await r.poll(now); return r.current(now)?.state ?? null; };
    return r;
}

test("other devices: the sequence measured on a real phone", async () => {
    const api = fakeAccount();
    const r = follow(api);
    const at = (s) => Date.parse(`2026-12-28T${s}Z`);
    const film = "tt32558705", dur = 9_495_616, show = "tt0804484", ep = `${show}:3:4`;

    api.push(film, "movie", film, at("23:38:04.604"), 0, 2_018_064, dur);
    let s = await r.at(at("23:38:31.604"));
    assert.deepEqual([s?.id, s?.timeMs], [film, 2_018_064 + 27_000]); // already playing, at the right spot
    assert.equal(r.current(at("23:40:31.604")).state.timeMs, 2_018_064 + 147_000);
    api.push(film, "movie", film, at("23:41:05.441"), 0, 2_198_121, dur);
    assert.equal((await r.at(at("23:41:06.441"))).timeMs, 2_199_121);
    api.push(film, "movie", film, at("23:47:29.951"), 2009, 2_580_617, dur);
    assert.equal(await r.at(at("23:47:31.917")), null); // paused
    api.push(film, "movie", film, at("23:51:23.938"), 0, 2_582_639, dur);
    assert.ok(await r.at(at("23:51:27.086"))); // resumed
    api.push(film, "movie", film, at("23:52:25.944"), 1745, 2_642_735, dur);
    assert.ok(await r.at(at("23:52:26.911"))); // stopped early: may be loading
    api.push(show, "series", ep, at("23:54:01.666"), 8 * 86_400_000, 1, 3_010_675);
    assert.equal(await r.at(at("23:54:01.922")), null); // another title opened, not playing yet
    api.push(show, "series", ep, at("23:54:24.033"), 0, 13_717, 2_915_204);
    assert.equal((await r.at(at("23:54:26.910")))?.videoId, ep);
    api.push(show, "series", ep, at("23:55:13.725"), 3003, 53_382, 2_915_204);
    assert.ok(await r.at(at("23:55:16.936")));
    assert.equal(r.current(at("23:57:50.000")), null); // the next push never came
});

test("other devices: loading at the start, then going on, leaving or moving on", async () => {
    const at = (sec) => NOW + sec * 1000;
    const setup = async () => {
        const api = fakeAccount();
        const r = follow(api);
        await r.at(at(-20));
        api.push("tt1", "movie", "tt1", at(0), 0, 60_000, 7_200_000);
        assert.ok(await r.at(at(2)));
        api.push("tt1", "movie", "tt1", at(9), 2000, 67_000, 7_200_000);
        assert.equal((await r.at(at(12)))?.timeMs, 67_000);
        return { api, r };
    };
    let { api, r } = await setup();
    assert.ok(r.current(at(170)));
    api.push("tt1", "movie", "tt1", at(181), 0, 210_000, 7_200_000);
    assert.equal((await r.at(at(185)))?.timeMs, 214_000);
    api.push("tt1", "movie", "tt1", at(240), 2000, 267_000, 7_200_000);
    assert.equal(await r.at(at(245)), null); // a later stop is a pause or an exit
    ({ r } = await setup());
    assert.equal(r.current(at(206)), null);
    ({ api, r } = await setup());
    api.push("tt2", "series", "tt2:1:1", at(30), 86_400_000, 1, 0);
    assert.equal(await r.at(at(32)), null);
});

test("other devices: expiry, wrong clocks, the end of the video and unrelated changes", async () => {
    const api = fakeAccount();
    const r = follow(api);
    const H = 3_600_000;
    api.push("tt1", "movie", "tt1", NOW - H, 0, 1000, 7_200_000);
    assert.equal(await r.at(NOW), null); // an hour old
    api.push("tt1", "movie", "tt1", NOW + 2 * H, 0, 60_000, 7_200_000); // that device's clock is 2 h ahead
    const s = await r.at(NOW + 10_000);
    assert.ok(s.timeMs >= 60_000 && s.timeMs <= 75_000);
    assert.equal(r.current(NOW + 300_000), null);
    api.push("tt1", "movie", "tt1", NOW + 3 * H, 0, 7_190_000, 7_200_000);
    await r.at(NOW + 20_000);
    assert.equal(r.current(NOW + 40_000), null);
    api.push("tt1", "movie", "tt1", NOW + 4 * H, 0, 60_000, 7_200_000);
    await r.at(NOW + 50_000);
    api.push("tt2", "movie", "", NOW + 4 * H, H, 0, 0);
    assert.equal((await r.at(NOW + 60_000))?.id, "tt1");
});

test("other devices: what this PC plays is never another device", async () => {
    const api = fakeAccount();
    const r = follow(api);
    api.push("tt1", "movie", "tt1", NOW, 0, 1000, 7_200_000);
    r.setLocal(true, "tt1");
    assert.equal(await r.at(NOW), null);
    r.setLocal(false);
    assert.equal(await r.at(NOW + 5000), null); // its last push still looks alive
    api.push("tt1", "movie", "tt1", NOW + 90_000, 0, 91_000, 7_200_000);
    assert.ok(await r.at(NOW + 95_000)); // continued on the phone
});

test("session: refused keys are dropped, and the key never reaches the log or a redirect", async (t) => {
    const logs = [];
    const api = fakeAccount();
    api.expired = true;
    const r = new Remote({ fetchImpl: api.fetch, onChange: () => {}, log: (m) => logs.push(m) });
    t.after(() => r.stop());
    r.start();
    r.setKey(KEY);
    await until(() => logs.length, "refusal");
    assert.equal(r.hasSession, false);
    r.setKey(KEY);
    assert.equal(r.hasSession, false); // not tried again
    assert.equal(api.calls, 1);
    r.setKey("ANOTHERKEY456");
    assert.equal(r.hasSession, true);
    r.stop();
    assert.equal(r.hasSession, false);
    assert.doesNotMatch(JSON.stringify(r) + require("node:util").inspect(r, { depth: 9 }), /SECRETSESSION|ANOTHERKEY/);

    let leaked = false;
    const evil = http.createServer(() => { leaked = true; }).listen(0, "127.0.0.1");
    const redir = http.createServer((_q, a) => a.writeHead(307, { Location: `http://127.0.0.1:${evil.address().port}/` }).end()).listen(0, "127.0.0.1");
    t.after(() => { evil.close(); redir.close(); });
    await sleep(50);
    const b = new Remote({ fetchImpl: fetch, onChange: () => {}, log: (m) => logs.push(m), api: `http://127.0.0.1:${redir.address().port}/` });
    b.setKey(KEY);
    await assert.rejects(b.poll(NOW), (e) => !e.message.includes(KEY));
    const quoting = new Remote({ fetchImpl: async (_u, i) => { throw new Error(i.body); }, onChange: () => {} });
    quoting.setKey(KEY);
    await assert.rejects(quoting.poll(NOW), (e) => !e.message.includes(KEY));
    assert.equal(leaked, false);
    assert.ok(!logs.join().includes(KEY));
    await assert.rejects(fetchJson(async () => new Response("x".repeat(50)), "u", {}, 10), /too large/);
});

test("session: nothing in the card writes to disk", () => {
    const dir = path.resolve(__dirname, "../../src/discord-card");
    for (const f of fs.readdirSync(dir)) assert.doesNotMatch(fs.readFileSync(path.join(dir, f), "utf8"), /from "(node:)?fs|writeFile|electron-store/, f);
});

// --- Service ------------------------------------------------------------------------------------

function service(t, over = {}) {
    const x = { now: NOW, cards: [], visible: true, other: null, local: [], keys: [], closed: 0, running: false };
    x.s = new CardService({
        discord: { set: (a) => x.cards.push(a), close: () => x.closed++ },
        remote: {
            start: () => { x.running = true; }, stop: () => { x.running = false; }, setKey: (k) => x.keys.push(k),
            setLocal: (busy, id) => x.local.push([busy, id]), current: () => (x.local.at(-1)[0] ? null : x.other),
        },
        enrich: (s) => s,
        systemLanguage: () => "pt-BR",
        windowVisible: () => x.visible,
        now: () => x.now,
        ...over,
    });
    x.show = (state) => { x.s.setState(state); x.s.refresh(); return x.cards.at(-1); };
    t.after(() => x.s.disable());
    return x;
}

test("service: this PC first, then other devices, then the menu", (t) => {
    const x = service(t);
    x.s.enable({ otherDevices: true });
    x.other = { state: movie({ id: "tt9", name: "On the phone" }), since: NOW - 5000 };
    assert.equal(x.running, true);
    let a = x.show(movie());
    assert.equal(a.details, "The Uprising");
    x.now += 5000; // the position runs between updates
    x.s.refresh();
    assert.deepEqual(x.cards.at(-1).timestamps, a.timestamps);
    assert.equal(x.show(EMPTY_STATE).details, "Navegando no catálogo"); // this PC's last sync is ignored for a while
    assert.deepEqual(x.local.at(-1), [true, "tt36983905"]);
    x.now += 11_000;
    x.s.refresh();
    a = x.cards.at(-1);
    assert.deepEqual([a.details, a.assets.small_image, a.assets.small_text], ["On the phone", IMAGES.device, "Assistindo em outro aparelho"]);
    assert.deepEqual(x.local.at(-1), [false, "tt36983905"]);
    x.s.enable({ otherDevices: true, privacy: true });
    assert.doesNotMatch(JSON.stringify(x.cards.at(-1)), /phone|tt9|device|aparelho/);
});

test("service: in the tray it shows playback but not the menu", (t) => {
    const x = service(t);
    x.s.enable({});
    x.visible = false;
    assert.equal(x.show(EMPTY_STATE), null);
    assert.equal(x.show(movie({ external: true })).details, "The Uprising");
    assert.match(JSON.stringify(x.show(movie({ paused: true }))), /The Uprising.*Pausado/);
    x.now += 3_600_000;
    x.s.refresh();
    assert.match(JSON.stringify(x.cards.at(-1)), /The Uprising.*Pausado/, "it stays");
    x.other = { state: movie({ id: "tt9", name: "On the phone" }), since: x.now };
    x.s.refresh();
    assert.equal(x.cards.at(-1).details, "On the phone", "what plays now counts more");
    x.other = null;
    x.show(EMPTY_STATE);
    x.s.windowHidden();
    x.now += 3_600_000;
    x.visible = true;
    x.s.windowShown();
    assert.equal(x.cards.at(-1).timestamps.start, x.now);
});

test("service: the session is only taken while the option is on, and turning off clears all", (t) => {
    const x = service(t);
    x.s.setSession(KEY);
    x.s.enable({});
    x.s.setSession(KEY);
    assert.deepEqual(x.keys, []);
    assert.equal(x.running, false);
    x.s.enable({ otherDevices: true });
    x.s.setSession(KEY);
    x.s.setSession({ bad: 1 });
    assert.deepEqual(x.keys, [KEY, ""]);
    x.s.disable();
    assert.deepEqual([x.running, x.closed], [false, 1]);
    const n = x.cards.length;
    x.show(movie());
    assert.equal(x.cards.length, n);
    x.s.enable({ language: "ja" });
    assert.equal(x.cards.at(-1).assets.small_text, "視聴中");
    x.s.pageGone();
    x.s.refresh();
    assert.equal(x.cards.at(-1).details, "カタログを閲覧中");
});

// --- Page side ----------------------------------------------------------------------------------

test("tracker: an external player keeps the card while Stremio shows other screens", () => {
    const Module = require("node:module");
    const sent = [];
    const mocks = { location: { hash: "#/", href: "https://web.stremio.com/#/" }, window: new EventTarget(), document: new EventTarget(), localStorage: { getItem: () => null, setItem() {} } };
    const saved = Object.fromEntries(Object.keys(mocks).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
    for (const [k, value] of Object.entries(mocks)) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
    const original = Module._load;
    Module._load = function (request, ...rest) {
        if (request === "electron") return { ipcRenderer: { send: (channel, arg) => sent.push([channel, arg]), on() {}, sendSync() {} }, webFrame: null, contextBridge: {}, shell: {} };
        return original.call(this, request, ...rest);
    };
    try {
        const { discordTracker } = require(path.resolve(__dirname, "../../dist/preload/ui/discordTracker.js"));
        const states = () => sent.filter(([c]) => c === "discord-card:state").map(([, s]) => s);
        const status = { position: 120.4, duration: 2820, state: "playing" };
        discordTracker.externalPosition(status);
        assert.equal(states().length, 0); // card turned off

        discordTracker.init();
        assert.equal(states().at(-1).route, "menu");
        discordTracker.lastPlayerState = {
            metaDetails: { id: "tt0903747", type: "series", name: "Breaking Bad", videos: [{ id: "tt0903747:2:3", season: 2, episode: 3, title: "Bee" }] },
            seriesInfoDetails: { season: 2, episode: 3 },
            selected: { streamRequest: { path: { id: "tt0903747:2:3" } } },
        };
        discordTracker._externalPlayerActive = true;
        const n = states().length;
        discordTracker.handleNavigation();
        assert.equal(states().length, n); // browsing does not replace it
        discordTracker.externalPosition(status);
        const s = states().at(-1);
        assert.deepEqual([s.route, s.id, s.videoId, s.episodeName, s.timeMs, s.durationMs, s.paused, s.loading, s.external],
            ["player", "tt0903747", "tt0903747:2:3", "Bee", 120_400, 2_820_000, false, false, true]);
        discordTracker.externalPosition({ ...status, state: "paused" });
        assert.equal(states().at(-1).paused, true);
        discordTracker._externalPlayerActive = false;
        discordTracker.handleNavigation();
        assert.equal(states().at(-1).route, "menu");
        discordTracker.stop();
    } finally {
        Module._load = original;
        for (const [k, d] of Object.entries(saved)) d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k];
    }
});
