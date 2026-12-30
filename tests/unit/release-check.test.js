// SPDX-License-Identifier: GPL-3.0-only
// A version must not be prepared from anything but good, finished results of its own commit.
const test = require("node:test");
const assert = require("node:assert/strict");
const { BUILD, INTERFACE, fileNames, runProblem, newest, repeats, scannedFiles, filesProblem } = require("../../scripts/release-check.js");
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

test("what the scan returns has to be a plain list", () => {
    const file = { name: "a.exe", sha256: "0".repeat(64) };
    assert.deepEqual(scannedFiles(JSON.stringify([file])), [file]);
    for (const text of [undefined, "", "[]", "{}", "null", JSON.stringify(file), JSON.stringify([[file]]), JSON.stringify([{ name: "a.exe" }]), JSON.stringify([{ ...file, sha256: "1" }])]) {
        assert.equal(scannedFiles(text), null, String(text));
    }
});

test("what the workflows skip is not part of the app, its package or its tests", () => {
    const fs = require("node:fs"), path = require("node:path"), { execFileSync } = require("node:child_process");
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
