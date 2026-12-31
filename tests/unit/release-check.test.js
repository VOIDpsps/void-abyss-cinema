// SPDX-License-Identifier: GPL-3.0-only
// A version must not be prepared from anything but good, finished results of its own commit.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const { BUILD, INTERFACE, PARTS, fileNames, runProblem, jobProblems, newest, repeats, scannedFiles, filesProblem } = require("../../scripts/release-check.js");
const { judge } = require("../../scripts/retry.js");

const sha = "a".repeat(40);
const run = (change = {}) => ({ id: 1, path: INTERFACE, head_branch: "main", head_sha: sha, status: "completed", conclusion: "success", event: "push", created_at: "2026-12-30T10:00:00Z", ...change });

test("only a finished and passed run of that commit counts", () => {
    assert.equal(runProblem("Tests", run(), INTERFACE, sha), null);
    assert.match(runProblem("Tests", undefined, INTERFACE, sha), /no run/);
    for (const conclusion of ["failure", "cancelled", "skipped", "neutral", "timed_out", "action_required", "stale", "startup_failure", null]) {
        assert.match(runProblem("Tests", run({ conclusion }), INTERFACE, sha), /ended as/, String(conclusion));
    }
    for (const status of ["queued", "in_progress", "waiting", "pending"]) assert.match(runProblem("Tests", run({ status, conclusion: null }), INTERFACE, sha), /not finished/, status);
    assert.match(runProblem("Tests", run({ head_sha: "b".repeat(40) }), INTERFACE, sha), /another commit/);
    assert.match(runProblem("Tests", run({ path: BUILD }), INTERFACE, sha), /another workflow/);
    assert.match(runProblem("Tests", run({ head_branch: "other" }), INTERFACE, sha), /branch other/);
});

test("the newest run decides, and the weekly one does not", () => {
    const old = run({ id: 1 }), failed = run({ id: 2, created_at: "2026-12-30T11:00:00Z", conclusion: "failure" }), weekly = run({ id: 3, created_at: "2026-12-30T12:00:00Z", event: "schedule" });
    assert.equal(newest([old, weekly, failed]).id, 2);
    assert.equal(newest([weekly]), undefined);
});

test("a test that passed only when repeated stops the version when the app was wrong", () => {
    const line = (change) => JSON.stringify({ sha, name: "look", passed: true, failures: [], ...change });
    const fail = (kind) => ({ kind, why: "why" });
    assert.deepEqual(repeats("T", line(), sha), { block: [], notes: [], missing: false });
    assert.equal(repeats("T", line({ failures: [fail("behavior")] }), sha).block.length, 1);
    assert.equal(repeats("T", line({ failures: [fail("timing")] }), sha).notes.length, 1);
    assert.equal(repeats("T", line({ failures: [fail("known")] }), sha).notes.length, 1);
    assert.equal(repeats("T", line({ failures: [fail("known"), fail("known")] }), sha).block.length, 2);
    // No explanation makes up for these
    for (const text of [null, "", "\n", line({ sha: "b" }), line({ passed: false })]) assert.equal(repeats("T", text, sha).missing, true, String(text));
});

test("a test whose record did not arrive stops the version, even if the others are fine", () => {
    const line = (name) => JSON.stringify({ sha, name, passed: true, failures: [] });
    assert.equal(repeats("T", [line("look"), line("menus")].join("\n"), sha, ["look", "menus"]).missing, false);
    const one = repeats("T", line("look"), sha, ["look", "menus"]);
    assert.equal(one.missing, true);
    assert.match(one.block[0], /no record of menus/);
});

test("a run is not enough when one of its parts was skipped, cancelled or is not there", () => {
    const job = (name, conclusion = "success", status = "completed") => ({ name, conclusion, status });
    assert.deepEqual(jobProblems("T", [job("a"), job("b"), job("other", "skipped")], ["a", "b"]), []);
    for (const conclusion of ["skipped", "cancelled", "failure", "neutral", "timed_out"]) assert.match(jobProblems("T", [job("a"), job("b", conclusion)], ["a", "b"])[0], /"b" ended as/);
    assert.match(jobProblems("T", [job("a"), job("b", null, "in_progress")], ["a", "b"])[0], /in_progress/);
    assert.match(jobProblems("T", [job("a")], ["a", "b"])[0], /"b" did not run/);
});

test("the parts that a version needs are the ones of the workflows: every test once, none left out", () => {
    const yaml = require("js-yaml"), read = (file) => yaml.load(fs.readFileSync(path.join(__dirname, "../..", file), "utf8"));
    const names = ({ jobs }) => Object.entries(jobs).flatMap(([id, job]) => (job.strategy ? job.strategy.matrix.include.map((m) => job.name.replace("${{ matrix.group }}", m.group)) : [job.name ?? id]));
    const build = read(BUILD), web = read(INTERFACE);
    assert.deepEqual(names(build).sort(), [...PARTS[BUILD].jobs].sort());
    // These two only work in the weekly check
    assert.deepEqual(names(web).filter((n) => !["services", "report"].includes(n)).sort(), [...PARTS[INTERFACE].jobs].sort());
    assert.deepEqual(web.jobs.interface.strategy.matrix.include.flatMap((m) => m.tests.split(" ")).sort(), [...PARTS[INTERFACE].tests].sort());
    assert.ok(JSON.stringify(build.jobs.tests).includes(`${PARTS[BUILD].tests[0]} --`));
    // Nothing that a version needs may be turned off by a condition, or go on after a failure
    for (const [jobs, ids] of [[build.jobs, ["tests", "installer"]], [web.jobs, ["web", "interface"]]]) for (const id of ids) {
        assert.equal(jobs[id].if, undefined, id);
        assert.equal(JSON.stringify(jobs[id]).includes("continue-on-error"), false, id);
    }
    // Two machines that write the same name would leave only one record
    assert.match(JSON.stringify(web.jobs.interface), /test-record-\$\{\{ matrix\.group \}\}/);
});

test("the weekly check tells of anything that did not go well, and nothing outside it", () => {
    const { jobs } = require("js-yaml").load(fs.readFileSync(path.join(__dirname, "../..", INTERFACE), "utf8"));
    assert.deepEqual([...jobs.report.needs].sort(), Object.keys(jobs).filter((name) => name !== "report").sort());
    // The condition is also valid JavaScript
    const told = (results, { ok = "true", event = "schedule", weekly = false } = {}) => {
        const needs = Object.fromEntries(["web", "interface", "services"].map((name) => [name, { result: results[name] ?? "success", outputs: {} }]));
        needs.services.outputs.ok = ok;
        return Boolean(new Function("needs", "github", "inputs", "always", `return ${jobs.report.if}`)(needs, { event_name: event }, { weekly }, () => true));
    };
    assert.equal(told({}), false);
    for (const name of ["web", "interface", "services"]) for (const result of ["failure", "cancelled", "skipped"]) assert.equal(told({ [name]: result }), true, `${name} ${result}`);
    assert.equal(told({ web: "failure", interface: "skipped" }), true);
    assert.equal(told({}, { ok: "false" }), true);
    assert.equal(told({}, { ok: "" }), true);
    assert.equal(told({ interface: "failure" }, { event: "workflow_dispatch", weekly: true }), true);
    assert.equal(told({ interface: "failure", services: "skipped" }, { event: "push" }), false);
});

test("the actions of the workflows are fixed by commit, with their version", () => {
    const { uses, loose, versions, compare, read } = require("../../scripts/pinned-actions.js");
    const ours = uses(read());
    assert.ok(ours.length > 20);
    assert.deepEqual(loose(ours), []);
    assert.equal(new Set(ours.map((u) => `${u.repo}@${u.ref}`)).size, new Set(ours.map((u) => u.repo)).size, "one version of each");
    assert.equal(loose(uses({ "a.yml": "      - uses: actions/checkout@v7\n      - uses: a/b/c@main # v1.0.0\n      - uses: ./.github/workflows/x.yml\n" })).length, 2);

    const [a, b, c] = ["a", "b", "c"].map((x) => x.repeat(40));
    const tags = versions(`${a}\trefs/tags/v1\n${a}\trefs/tags/v1.9.0\n${c}\trefs/tags/v1.10.0\n${b}\trefs/tags/v1.10.0^{}\n`);
    assert.deepEqual([...tags], [["v1.9.0", a], ["v1.10.0", b]]);
    const use = (ref, version) => compare([{ repo: "x/y", ref, version }], () => tags);
    assert.deepEqual(use(b, "v1.10.0"), { problems: [], news: [] });
    assert.match(use(a, "v1.9.0").news[0], /v1\.9\.0 → `x\/y@b{40} # v1\.10\.0`/);
    assert.match(use(c, "v1.9.0").problems[0], /is now a{40}, and we use c{40}/);
});

test("a failed try is told apart: the app was wrong, or something did not come in time", () => {
    // What the interface tests wrote on 2026-12-30, hours before 0.5.1 went out with that defect
    assert.equal(judge("[look] PASS home\n[look] FAIL AssertionError [ERR_ASSERTION]: discover: the line under 0 of 12\n").kind, "behavior");
    assert.equal(judge("[external] FAIL Error: Timed out waiting for VLC\n").kind, "timing");
    assert.equal(judge("").kind, "timing");
    assert.equal(judge("✖ a unit test\n").kind, "behavior");
    assert.equal(judge("AssertionError", "it depends on the machine").kind, "known");
});

test("the file is the installer, and the one scanned", () => {
    const setup = { name: "The Voids Abyss Cinema Setup 1.2.3.exe", sha256: "1" };
    assert.equal(filesProblem("1.2.3", [setup], [setup]), null);
    assert.match(filesProblem("1.2.4", [setup], [setup]), /1\.2\.4/);
    assert.match(filesProblem("1.2.3", [setup, { name: "other.exe", sha256: "2" }], [setup]), /other\.exe/);
    assert.match(filesProblem("1.2.3", [setup], [{ ...setup, sha256: "3" }]), /not the files/);
    assert.match(filesProblem("1.2.3", [setup], []), /not the files/);
    assert.match(filesProblem("1.2.3", [], []), /none/);
});

test("a release with only the installer: installed copies take it, and an old portable one takes nothing", () => {
    const { selectUpdateAsset } = require("../../dist/utils/updateInstall.js");
    // GitHub turns the spaces into dots
    const assets = [...fileNames("1.2.3").map((name) => ({ name: name.replaceAll(" ", ".") })), { name: "SHA256SUMS.txt" }];
    assert.equal(selectUpdateAsset(assets, "win-setup", "x64").name, "The.Voids.Abyss.Cinema.Setup.1.2.3.exe");
    assert.equal(selectUpdateAsset(assets, "win-portable", "x64"), null);
});

test("everything that is installed goes in the part of the installer that is scanned", () => {
    // By default videos are left beside it, and the scanners only open that part
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(__dirname, "../../package.json"), "utf8")).build.nsis.preCompressedFileExtensions, []);
});

test("what the scan returns has to be a plain list", () => {
    const file = { name: "a.exe", sha256: "0".repeat(64) };
    assert.deepEqual(scannedFiles(JSON.stringify([file])), [file]);
    for (const text of [undefined, "", "[]", "{}", "null", JSON.stringify(file), JSON.stringify([[file]]), JSON.stringify([{ name: "a.exe" }]), JSON.stringify([{ ...file, sha256: "1" }])]) {
        assert.equal(scannedFiles(text), null, String(text));
    }
});

test("what the workflows skip is not part of the app, its package or its tests", () => {
    const { execFileSync } = require("node:child_process");
    const root = path.resolve(__dirname, "../..");
    const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
    const skipped = ["fork-windows", "fork-interface"].map((f) => /paths-ignore: \[(.*)\]/.exec(read(`.github/workflows/${f}.yml`))[1]);
    assert.equal(skipped[0], skipped[1]);
    assert.equal(skipped[0], "'*.md', '.github/*.md', '.github/ISSUE_TEMPLATE/**', 'docs/**'");
    // Nothing that is packed, copied or run mentions them, except in addresses, comments and messages
    const files = execFileSync("git", ["ls-files", "src", "scripts", "build", "assets", "copyComponents.js", "package.json"], { cwd: root, encoding: "utf8" }).trim().split("\n")
        .filter((f) => !f.startsWith("scripts/dev/")); // they read the texts, but no workflow runs them
    for (const file of files.filter((f) => /\.(js|ts|json|nsh|ps1|html)$/.test(f))) {
        for (const line of read(file).split("\n")) {
            if (!/["'`/](docs\/|[\w.-]+\.md\b)/.test(line) || /https?:\/\//.test(line)) continue;
            // Release reads the notes from the commit it releases, not from a build
            assert.ok(file === "scripts/release-check.js", `${file}: ${line.trim()}`);
        }
    }
});
