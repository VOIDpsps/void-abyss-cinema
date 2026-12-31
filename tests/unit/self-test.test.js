// SPDX-License-Identifier: GPL-3.0-only
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const root = path.join(__dirname, "../.."), dist = path.join(root, "dist/self-test");
const { selfTestAsked } = require(path.join(dist, "args.js"));
const { readPattern } = require(path.join(dist, "picture.js"));
const { judge, judgeAll, together, verdict } = require(path.join(dist, "judge.js"));
const { reportName, saveReport, scrub, tidy } = require(path.join(dist, "report.js"));
const { CHECKS, STATES } = require(path.join(dist, "types.js"));
const { problems, diagnosis } = require(path.join(root, "scripts/self-test-report.js"));
const media = JSON.parse(fs.readFileSync(path.join(root, "assets/self-test/media.json"), "utf8"));
const [video] = media.videos;
const card = { graphics: true, gaveUp: false, acceleration: true, front: true, sound: true, decodes: { [video.id]: true } };
const good = () => ({
    plays: { started: true, codec: "h264", width: 1920, height: 1080, fps: 60, bits: 8 }, decoder: { current: "d3d11va" }, asked: 150,
    picture: { frame: 150, colorError: 1 }, window: { frame: 150, colorError: 3 }, smooth: { seconds: 5, expected: 300, reached: 300, dropped: 0 }, sync: { device: true, samples: 50, medianMs: 4, worstMs: 12 },
});

test("only the exact argument opens it, never with a link", () => {
    assert.equal(selfTestAsked(["app.exe", "--self-test"]), true);
    for (const argv of [["app.exe"], ["--self-test"], ["app.exe", "--self-test=quick"], ["app.exe", "self-test"], ["app.exe", "--SELF-TEST"], ["app.exe", "--self-test", "stremio://x"], ["app.exe", "Stremio:///x", "--self-test"], ["app.exe", "\"stremio://x", "--self-test"], ["app.exe", "stremio://x --self-test"]]) assert.equal(selfTestAsked(argv), false, argv.join(" "));
});

test("the videos are the ones that media.json describes, and stay small", () => {
    let bytes = 0;
    for (const v of media.videos) {
        const data = fs.readFileSync(path.join(root, "assets/self-test", v.file));
        assert.equal(crypto.createHash("sha256").update(data).digest("hex"), v.sha256, v.id);
        bytes += data.length;
    }
    assert.ok(bytes < 5e6, `${bytes} bytes go into every installation`);
    assert.deepEqual(fs.readdirSync(path.join(root, "assets/self-test")).sort(), [...media.videos.map((v) => v.file), "media.json"].sort());
});

/** Draws the pattern as the videos have it, in a window of any shape. */
function draw(frame, width, height, { shift = 0, blur = false } = {}) {
    const px = Buffer.alloc(width * height * 4), w = Math.min(width, height * 16 / 9), h = w * 9 / 16, left = (width - w) / 2, top = (height - h) / 2;
    const box = ({ x, y, w: bw, h: bh, step }, i, [r, g, b]) => {
        for (let yy = Math.round(top + y * h); yy < top + (y + bh) * h; yy++) for (let xx = Math.round(left + (x + step * i) * w); xx < left + (x + step * i + bw) * w; xx++) px.set([b, g, r, 255], (yy * width + xx) * 4);
    };
    const { bits, colors } = media.pattern, on = Array.from({ length: bits.count }, (_, i) => (frame >> i) & 1);
    [...on, on.reduce((a, b) => a + b) % 2, 1].forEach((b, i) => box(bits, i, Array(3).fill(b ? (blur ? 130 : 254) : 0)));
    colors.rgb.forEach((rgb, i) => box(colors, i, [0, 2, 4].map((c) => Math.max(0, parseInt(rgb.slice(c, c + 2), 16) - shift))));
    return px;
}

test("the pattern: number of the frame and colors, with bars around, and nothing invented when it is not there", () => {
    for (const [w, h] of [[1280, 720], [1000, 900], [1920, 600]]) for (const n of [0, 1, 150, 479]) assert.deepEqual(readPattern(draw(n, w, h), w, h, media.pattern), { frame: n, colorError: 0 }, `${n} in ${w}x${h}`);
    assert.equal(readPattern(draw(150, 1280, 720, { shift: 12 }), 1280, 720, media.pattern).colorError, 12);
    const none = { frame: null, colorError: null };
    assert.deepEqual(readPattern(Buffer.alloc(1280 * 720 * 4), 1280, 720, media.pattern), none, "black");
    assert.deepEqual(readPattern(Buffer.alloc(1280 * 720 * 4, 255), 1280, 720, media.pattern), none, "white");
    assert.deepEqual(readPattern(draw(150, 1280, 720, { blur: true }), 1280, 720, media.pattern), none, "two frames mixed");
    assert.deepEqual(readPattern(Buffer.alloc(100), 1280, 720, media.pattern), none, "half a picture");
});

test("each check: good, bad and in between", () => {
    const state = (check, change, machine = card) => judge(check, video, { ...good(), ...change }, machine).state;
    for (const check of CHECKS) {
        assert.equal(state(check), "approved", check);
        assert.equal(judge(check, video, {}, card).state, "interrupted", `${check} without a measure`);
    }
    const plays = good().plays;
    for (const wrong of [{ started: false }, { codec: "vp9" }, { width: 1280 }, { fps: 59 }, { fps: null }, { bits: 10 }, { bits: null }]) assert.equal(state("plays", { plays: { ...plays, ...wrong } }), "failed", JSON.stringify(wrong));

    const no = { decoder: { current: "no" } };
    assert.equal(state("decoder", no), "failed", "the card could");
    assert.equal(state("decoder", no, { ...card, decodes: { [video.id]: false } }), "not_supported");
    assert.equal(state("decoder", no, { ...card, decodes: {} }), "inconclusive");
    assert.equal(state("decoder", { decoder: { current: null } }), "inconclusive");
    assert.equal(state("decoder", no, { ...card, acceleration: false }), "ignored");

    for (const check of ["picture", "window"]) for (const [seen, expected] of [[{ frame: 151, colorError: 0 }, "failed"], [{ frame: null, colorError: null }, "failed"], [{ frame: 150, colorError: 8 }, "approved"], [{ frame: 150, colorError: 12 }, "inconclusive"], [{ frame: 150, colorError: 17 }, "failed"]]) assert.equal(state(check, { [check]: seen }), expected, `${check} ${JSON.stringify(seen)}`);

    const smooth = (reached, dropped = 0, expected = 300) => ({ smooth: { seconds: 5, expected, reached, dropped } });
    assert.equal(state("smooth", smooth(299)), "approved");
    assert.equal(state("smooth", smooth(296)), "inconclusive");
    assert.equal(state("smooth", smooth(290)), "failed");
    assert.equal(state("smooth", smooth(300, 9)), "failed", "what mpv dropped counts too");
    assert.equal(state("smooth", smooth(0, 0, 0)), "inconclusive");
    assert.equal(state("smooth", { smooth: { seconds: 1, expected: 59, reached: 59, dropped: 0 } }), "inconclusive", "a second is not enough");
    for (const reached of [200, 300]) assert.equal(state("smooth", smooth(reached), { ...card, graphics: false }), "inconclusive", "without a card speed says nothing, not even when it is good");
    assert.equal(state("smooth", smooth(300), { ...card, gaveUp: true }), "failed", "the player left the card in the middle");
    assert.equal(state("smooth", smooth(200), { ...card, front: false }), "inconclusive");
    assert.equal(state("smooth", smooth(300), { ...card, front: false }), "approved");

    for (const [sync, expected] of [[{ samples: 3, medianMs: 0, worstMs: 0 }, "inconclusive"], [{ samples: 50, medianMs: 60, worstMs: 80 }, "inconclusive"], [{ samples: 50, medianMs: 120, worstMs: 130 }, "failed"]]) assert.equal(state("sync", { sync: { device: true, ...sync } }), expected);
    const silent = { sync: { device: false, samples: 0, medianMs: 0, worstMs: 0 } };
    assert.equal(state("sync", silent), "failed", "the PC has sound and the player does not");
    assert.equal(state("sync", silent, { ...card, sound: false }), "not_supported");
    assert.equal(state("sync", silent, { ...card, sound: null }), "inconclusive");
});

test("rounds: an error of content counts once, speed needs a majority, and disagreement decides nothing", () => {
    const rounds = (...states) => states.map((state) => ({ state, reason: state, measured: null }));
    const state = (check, ...states) => together(check, rounds(...states)).state;
    assert.equal(state("window", "approved", "failed", "approved"), "failed");
    assert.equal(state("smooth", "approved", "failed", "approved"), "inconclusive");
    assert.equal(state("smooth", "approved", "failed", "failed"), "failed");
    assert.equal(state("smooth", "approved", "inconclusive", "approved"), "approved");
    assert.equal(state("smooth", "approved", "approved", "interrupted"), "interrupted");
    assert.equal(state("sync", "not_supported", "not_supported", "not_supported"), "not_supported");
    assert.equal(state("decoder", "approved", "not_supported", "not_supported"), "inconclusive");
    assert.equal(state("plays"), "interrupted");
});

test("the whole is approved only when everything was measured and is good", () => {
    const all = (measured, machine = card, rounds = 1) => verdict(judgeAll([video], new Map([[video.id, measured]]), machine, rounds)).state;
    assert.equal(all([good()]), "approved");
    assert.equal(all([]), "interrupted");
    assert.equal(all([good(), good()], card, 3), "interrupted", "a round is missing");
    assert.equal(all([{ ...good(), sync: undefined }]), "interrupted");
    assert.equal(all([{ ...good(), sync: { device: false, samples: 0, medianMs: 0, worstMs: 0 } }], { ...card, sound: false }), "approved", "without a sound device, and it says so");
    assert.equal(all([good()], { ...card, graphics: false }), "inconclusive", "without a graphics card");
    assert.equal(all([{ ...good(), window: { frame: 9, colorError: 0 } }]), "failed");
    assert.equal(verdict([]).state, "inconclusive");
    assert.equal(verdict([{ video: "v", check: "smooth", state: "not_supported" }]).state, "inconclusive", "nothing was tested");
});

const report = (change = {}) => ({
    format: "voids-abyss-self-test", diagnosis: diagnosis(), app: { version: "0.7.0", commit: "a".repeat(40), changed: false, packaged: true, asarSha256: "b".repeat(64) }, startedAt: "2026-12-31T12:00:00.000Z", finishedAt: "2026-12-31T12:01:00.000Z",
    mode: "quick", roundsAsked: 1, verdict: "approved", reason: "", environment: null, results: judgeAll([video], new Map([[video.id, [good()]]]), card, 1), notCovered: [], ...change,
});

test("a report is proof only of its commit, its file and its version of the diagnosis", () => {
    const asked = { commit: "a".repeat(40), asar: "b".repeat(64), version: diagnosis() };
    assert.deepEqual(problems(report(), asked), []);
    const { app } = report();
    for (const [change, why] of [
        [{ app: { ...app, commit: "c".repeat(40) } }, /commit/], [{ app: { ...app, commit: null } }, /unknown/], [{ app: { ...app, changed: true } }, /changes/], [{ app: { ...app, packaged: false } }, /sources/],
        [{ app: { ...app, asarSha256: "d".repeat(64) } }, /another program file/], [{ app: { ...app, asarSha256: null } }, /which program file/], [{ diagnosis: 0 }, /diagnosis/], [{ finishedAt: null }, /finish/],
        [{ verdict: "inconclusive" }, /inconclusive/], [{ results: [] }, /No video/], [{ roundsAsked: 3 }, /rounds are missing/], [{ format: "x" }, /not a report/],
        [{ results: report().results.map((r) => (r.check === "window" ? { ...r, state: "failed" } : r)) }, /window is "failed"/], [{ results: report().results.map((r) => (r.check === "sync" ? { ...r, state: "ok" } : r)) }, /unknown state/],
    ]) assert.match(problems(report(change), asked).join(" "), why);
    for (const nothing of [null, [], "approved", {}]) assert.equal(problems(nothing, asked).length, 1);
    assert.deepEqual([...STATES].sort(), ["approved", "failed", "ignored", "inconclusive", "interrupted", "not_supported"]);
});

test("reports: nothing personal, and the folder stays small without touching other files", () => {
    for (const text of ["ENOENT: open 'C:\\Users\\Ana Lima\\AppData\\x.mp4'", "failed /home/ana/films/a.mkv now", "\\\\server\\share\\ana", "https://ana.example/x?token=1", "at 192.168.0.12", "ana@example.com"]) assert.doesNotMatch(scrub(text), /ana|server|token|192/i, text);
    for (const text of ["1920x1080, 60 fps", "ANGLE (AMD, AMD Radeon RX 9070 XT (0x7550) Direct3D11 vs_5_0 ps_5_0, D3D11)", "32.0.21013.1000", "h264-1080p60/picture"]) assert.equal(scrub(text), text);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "self-test-unit-"));
    for (let i = 0; i < 25; i++) saveReport(dir, reportName(new Date(Date.UTC(2026, 0, 1, 0, 0, i))), report({ reason: "see C:\\Users\\Ana\\x" }), "pt-BR");
    for (const other of ["notes.md", "self-test-x.json", "self-test-20260101-000000.json.bak"]) fs.writeFileSync(path.join(dir, other), "mine");
    tidy(dir);
    const left = fs.readdirSync(dir), names = left.filter((f) => /^self-test-\d{8}-\d{6}\.json$/.test(f)).sort();
    assert.equal(names.length, 20);
    assert.equal(names.at(-1), "self-test-20260101-000024.json");
    for (const other of ["notes.md", "self-test-x.json", "self-test-20260101-000000.json.bak"]) assert.ok(left.includes(other), other);
    assert.doesNotMatch(fs.readFileSync(path.join(dir, names[5]), "utf8"), /Ana/);
    assert.match(fs.readFileSync(path.join(dir, names[5].replace("json", "md")), "utf8"), /# Autoteste: Aprovado/);
    tidy(dir, { reports: 20, bytes: 1 });
    assert.equal(fs.readdirSync(dir).filter((f) => /^self-test-\d{8}-\d{6}\.json$/.test(f)).length, 1, "the newest always stays");
    fs.rmSync(dir, { recursive: true });
});

test("the self-test stays apart: no option of the app, no other way in, and no defect in what is distributed", () => {
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    const mentions = walk(path.join(root, "src")).filter((f) => /\.(ts|js|html)$/.test(f) && !f.includes(`${path.sep}self-test${path.sep}`) && /self-?test/i.test(fs.readFileSync(f, "utf8"))).map((f) => path.relative(root, f));
    assert.deepEqual(mentions, [path.join("src", "main.ts")]);
    const own = walk(path.join(root, "src/self-test")).filter((f) => f.endsWith(".ts")).map((f) => fs.readFileSync(f, "utf8")).join("\n");
    assert.doesNotMatch(own, /child_process|createServer|\.listen\(|process\.env|https?:\/\/|fetch\(|openExternal|setLoginItemSettings/);
    const { files } = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).build;
    assert.ok(!files.some((f) => /^(tests|scripts)/.test(f)));
});

test("the bits of a pixel format: the 12 of nv12, what a graphics card gives for 8 bits, is not of bits", () => {
    const { bitsOf } = require("../../dist/self-test/run.js");
    for (const [format, bits] of [["nv12", 8], ["yuv420p", 8], ["p010", 10], ["yuv420p10", 10], ["yuv420p10le", 10], ["p012", 12], ["yuv420p12", 12], ["d3d11", null], ["", null]]) assert.equal(bitsOf(format), bits, format);
});
