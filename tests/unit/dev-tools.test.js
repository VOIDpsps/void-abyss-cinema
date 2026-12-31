// SPDX-License-Identifier: GPL-3.0-only
const test = require("node:test");
const assert = require("node:assert/strict");
const { TEXT, interfaceFor, repeatedOptions, missingScripts, powershellOf, readTests } = require("../../scripts/dev/check.js");
const { look, verdict, reason } = require("../../scripts/dev/runs.js");

test("check: an option that the npm script already has, and scripts that do not exist", () => {
    const scripts = { "build:win": "electron-builder --win --x64 --publish never", dist: "tsc" };
    // What made a build of 2026-12-30 fail after eight minutes
    assert.equal(repeatedOptions(scripts, { a: "- run: npm run build:win -- --publish never\n" }).length, 1);
    assert.deepEqual(repeatedOptions(scripts, { a: "npm run build:win -- -c.win.target=nsis; fi\nnpm run dist -- --publish never" }), []);
    assert.equal(missingScripts(scripts, { a: "`npm run dist` and `npm run gone`." }).length, 1);
    assert.deepEqual(missingScripts(scripts, { a: 'npm run "test:e2e:$test"' }), []);
});

test("check: the interface tests that go with a change, and what is only text", () => {
    const known = ["look", "menus", "minimize", "language", "accessibility", "card", "year"];
    assert.deepEqual(interfaceFor(["src/look/apply.ts"], known), ["look"]);
    assert.deepEqual(interfaceFor(["src/preload/ui/settings/x.ts", "tests/e2e/year.js", "tests/e2e/harness.js"], known), ["menus", "language", "accessibility", "year"]);
    for (const f of ["README.pt-BR.md", ".github/README.md", "docs/home.jpg"]) assert.ok(TEXT.test(f), f);
    for (const f of ["licenses/a.md", "src/a.md", ".github/workflows/a.yml", "package.json"]) assert.ok(!TEXT.test(f), f);
});

test("check: a skipped test and a file that said nothing are not passed tests", () => {
    const line = (o) => JSON.stringify({ ok: true, name: "n", file: "/x/a.test.js", skip: null, ...o });
    const seen = readTests([line(), line({ skip: true }), line({ skip: "why" }), line({ ok: false })].join("\n"), ["tests/unit/a.test.js", "tests/unit/b.test.js"]);
    assert.deepEqual([seen.passed, seen.failed.length, seen.skipped.length, seen.silent], [1, 1, 2, ["tests/unit/b.test.js"]]);
    assert.equal(readTests("", ["a.test.js"]).passed, 0);
});

test("check: PowerShell of the workflows, wherever its shell is set", () => {
    const found = powershellOf({ jobs: { a: { steps: [{ run: "bash" }, { shell: "pwsh", run: "$x = '${{ github.token }}'" }] }, b: { defaults: { run: { shell: "pwsh" } }, steps: [{ name: "n", run: "1" }, { shell: "bash", run: "2" }] }, c: { uses: "./x.yml" } } });
    assert.deepEqual(found.map((f) => f.text), ["$x = 'expression'", "1"]);
});

test("runs: a failed step is told before its job ends, and each thing once", () => {
    const told = new Set(), job = { id: 1, name: "windows", status: "in_progress", conclusion: null, started_at: "2026-12-30T10:00:00Z", steps: [{ number: 1, name: "a", conclusion: "success" }, { number: 2, name: "Unit tests", conclusion: "failure" }] };
    assert.match(look([job], told)[0].text, /Unit tests/);
    assert.deepEqual(look([job], told), []);
    const [end] = look([{ ...job, status: "completed", conclusion: "failure", completed_at: "2026-12-30T10:02:19Z" }], told);
    assert.ok(end.bad);
    assert.match(end.text, /2min19s/);
    assert.deepEqual(look([{ id: 2, name: "report", status: "completed", conclusion: "skipped" }], told), []);
});

test("runs: only finished and passed is passed", () => {
    const r = (status, conclusion = null) => ({ status, conclusion });
    assert.equal(verdict([r("completed", "success"), r("completed", "success")]), 0);
    assert.equal(verdict([r("completed", "success"), r("in_progress")]), 3);
    assert.equal(verdict([r("in_progress"), r("completed", "failure")]), 1);
    for (const c of ["cancelled", "skipped", "timed_out", "neutral", null]) assert.equal(verdict([r("completed", c)]), 1, String(c));
});

test("runs: the reason out of a log", () => {
    const log = "2026-12-30T10:00:00.1Z fine\n2026-12-30T10:00:01.1Z ✖ failing tests:\n2026-12-30T10:00:01.2Z ✖ network paths\n2026-12-30T10:00:02.1Z ##[error]Process completed with exit code 1.\n";
    assert.deepEqual(reason(log), ["Process completed with exit code 1.", "✖ failing tests:", "✖ network paths", "##[error]Process completed with exit code 1.", ""]);
});

test("the version is the same in the two files that have it, and it has its changes written", () => {
    const fs = require("node:fs"), path = require("node:path"), root = path.join(__dirname, "../..");
    const { version } = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
    assert.equal(fs.readFileSync(path.join(root, "version"), "utf8").trim(), version);
    assert.match(fs.readFileSync(path.join(root, "CHANGES.md"), "utf8"), new RegExp(`^## ${version.replaceAll(".", "\\.")}$`, "m"));
});
