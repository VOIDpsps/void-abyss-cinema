// SPDX-License-Identifier: GPL-3.0-only
// For CI only: says whether a build can become a version. Used by fork-release.yml.
// The rule: only a result that is there, is finished and is good counts. Anything else is a no.
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const BUILD = ".github/workflows/fork-windows.yml", INTERFACE = ".github/workflows/fork-interface.yml";
/**
 * What each workflow is made of. A run is also "success" when a part of it was skipped or is no longer
 * there, so each one has to be found by its name. tests/unit/release-check.test.js compares this with the workflows.
 */
const PARTS = {
	[BUILD]: { jobs: ["tests", "installer"], tests: ["features-risks"] },
	[INTERFACE]: { jobs: ["web", "interface 1", "interface 2", "interface 3", "interface 4"], tests: ["look", "themes", "menus", "language", "details", "year", "minimize", "external", "player", "accessibility", "self-test", "html5-download", "title-bar", "sources"] },
};
/** Not part of the app: they can change after the build. */
const OUTSIDE = [":!*.md", ":!.github", ":!docs", ":!tests", ":!scripts/dev"];
const fileNames = (version) => [`The Voids Abyss Cinema Setup ${version}.exe`];

/** Why a run is not proof that its commit is good, or null. */
function runProblem(what, run, file, sha) {
	if (!run) return `${what}: there is no run for this commit.`;
	if (run.path !== file) return `${what}: run ${run.id} is of another workflow (${run.path}).`;
	if (run.head_branch !== "main") return `${what}: run ${run.id} is of the branch ${run.head_branch}.`;
	if (sha && run.head_sha !== sha) return `${what}: run ${run.id} is of another commit.`;
	if (run.status !== "completed") return `${what}: run ${run.id} has not finished (${run.status}).`;
	if (run.conclusion !== "success") return `${what}: run ${run.id} ended as "${run.conclusion}".`;
	return null;
}

/** The parts of a run that are not there, or did not pass. */
function jobProblems(what, jobs, expected) {
	return expected.flatMap((name) => {
		const found = jobs.filter((j) => j.name === name);
		if (!found.length) return [`${what}: the part "${name}" did not run.`];
		return found.filter((j) => j.conclusion !== "success").map((j) => `${what}: the part "${name}" ended as "${j.conclusion ?? j.status}".`);
	});
}

/** The newest one decides, even if an older one passed. The weekly run uses another Stremio Web. */
function newest(runs) {
	return runs.filter((r) => r.event !== "schedule").sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)[0];
}

/**
 * Reads what scripts/retry.js wrote. `block`: a test saw the app do something wrong and passed when
 * repeated, which is a real defect until someone explains it. `notes`: a slow machine, most likely.
 */
function repeats(what, text, sha, expected = []) {
	if (!text?.trim()) return { block: [`${what}: no record of how the tests went.`], notes: [], missing: true };
	const block = [], notes = [], names = new Set(text.trim().split("\n").map((line) => JSON.parse(line).name));
	const absent = expected.filter((name) => !names.has(name));
	let missing = absent.length > 0;
	if (missing) block.push(`${what}: no record of ${absent.join(", ")}.`);
	for (const line of text.trim().split("\n")) {
		const { name, passed, failures, sha: at } = JSON.parse(line);
		if (at !== sha || !passed) { block.push(`${what}: the record of "${name}" is not of a passed test of this commit.`); missing = true; continue; }
		for (const { kind, why } of failures) {
			// A known one fails now and then, not most of the time
			(kind === "behavior" || (kind === "known" && failures.length > 1) ? block : notes).push(`${what}, ${name}: ${why}`);
		}
	}
	return { block, notes, missing };
}

/** What the scan returned, or null when it is not a plain list of names and hashes. */
function scannedFiles(text) {
	try {
		const files = JSON.parse(text).map(({ name, sha256: hash }) => ({ name, sha256: hash }));
		return files.length && files.every((f) => typeof f.name === "string" && /^[0-9a-f]{64}$/.test(f.sha256)) ? files : null;
	} catch { return null; }
}

/** The files have to be exactly the ones expected and the ones scanned. */
function filesProblem(version, found, scanned) {
	const expected = fileNames(version).sort();
	const list = (files) => files.map((f) => f.name).sort().join(", ") || "none";
	if (list(found) !== expected.join(", ")) return `The build has ${list(found)}; a version needs ${expected.join(", ")}.`;
	if (scanned && JSON.stringify([...found].sort((a, b) => a.name.localeCompare(b.name))) !== JSON.stringify([...scanned].sort((a, b) => a.name.localeCompare(b.name)))) return "These are not the files that were scanned.";
	return null;
}

module.exports = { BUILD, INTERFACE, PARTS, fileNames, runProblem, jobProblems, newest, repeats, scannedFiles, filesProblem };
if (require.main !== module) return;

const repo = process.env.GITHUB_REPOSITORY;
const run = (cmd, ...args) => execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 64 << 20 });
const api = (address) => JSON.parse(run("gh", "api", `repos/${repo}/${address}`));
const runsOf = (file, query) => api(`actions/workflows/${path.basename(file)}/runs?${query}`).workflow_runs;
const fail = (problems) => {
	for (const p of problems) console.log(`::error::${p}`);
	fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `**Not ready for a version**\n\n${problems.map((p) => `- ${p}`).join("\n")}\n`);
	process.exit(1);
};
const sha256 = (file) => require("crypto").createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const appChanged = (from, to) => run("git", "diff", "--name-only", from, to, "--", ".", ...OUTSIDE).trim();

function record(runId) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "record-"));
	try {
		// One from each machine
		run("gh", "run", "download", String(runId), "--repo", repo, "--pattern", "test-record*", "--dir", dir);
		return fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith("test-record.jsonl")).map((f) => fs.readFileSync(path.join(dir, f), "utf8").trim()).join("\n");
	} catch { return null; }
}

/** The build, its tests and the commit. Prints what the next jobs need. */
function check() {
	const { RUN_ID, EXPLAINED, REHEARSAL } = process.env;
	if (RUN_ID && !/^[0-9]+$/.test(RUN_ID)) fail(["run_id must be a number."]);
	const build = RUN_ID ? api(`actions/runs/${RUN_ID}`) : newest(runsOf(BUILD, "branch=main&per_page=20"));
	let problem = runProblem("Windows build", build, BUILD);
	if (problem) fail([problem]);
	const sha = build.head_sha;
	try { run("git", "merge-base", "--is-ancestor", sha, "HEAD"); } catch { fail(["That build is not from this branch."]); }

	const problems = [];
	const interfaceRun = newest(runsOf(INTERFACE, `head_sha=${sha}&per_page=50`));
	problem = runProblem("Interface tests", interfaceRun, INTERFACE, sha);
	if (problem) problems.push(problem);
	const changed = appChanged(sha, "HEAD");
	if (changed) problems.push(`The app changed after that build (${changed.split("\n").slice(0, 5).join(", ")}). Use a newer one.`);

	const version = run("git", "show", `${sha}:version`).trim();
	if (!/^\d+\.\d+\.\d+$/.test(version)) fail([`Version "${version}" is not like 1.2.3.`]);
	if (JSON.parse(run("git", "show", `${sha}:package.json`)).version !== version) problems.push("version and package.json differ.");
	const notes = fs.readFileSync("CHANGES.md", "utf8").split(/^(?=## )/m).find((part) => part.split("\n")[0] === `## ${version}`)?.split("\n").slice(1).join("\n").trim();
	if (!notes) problems.push(`CHANGES.md has no section for ${version}.`);
	const published = api("releases?per_page=100").some((r) => r.tag_name === `v${version}` && !r.draft);
	if (published && REHEARSAL !== "true") problems.push(`v${version} is already published.`);
	if (problems.length) fail(problems);

	const parts = [["Windows build", build, PARTS[BUILD]], ["Interface tests", interfaceRun, PARTS[INTERFACE]]];
	const absent = parts.flatMap(([what, { id }, { jobs }]) => jobProblems(what, api(`actions/runs/${id}/jobs?per_page=100`).jobs, jobs));
	if (absent.length) fail(absent);
	const results = parts.map(([what, { id }, { tests }]) => repeats(what, record(id), sha, tests));
	const block = results.flatMap((r) => r.block), seen = results.flatMap((r) => r.notes);
	// An explanation covers a test that was repeated, never a result that is not there
	if (results.some((r) => r.missing)) fail(block);
	if (block.length && !EXPLAINED?.trim()) fail([...block, "Find out why first. If it is not a defect, run again with the explanation in \"explained\"."]);

	fs.writeFileSync("notes.md", `${notes}\n`);
	fs.appendFileSync(process.env.GITHUB_OUTPUT, `sha=${sha}\nrun_id=${build.id}\nversion=${version}\n`);
	fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, [
		`**v${version}**, commit ${sha}`, "",
		`- [Windows build](${build.html_url}) and [interface tests](${interfaceRun.html_url}) of that commit passed.`,
		...block.map((b) => `- Repeated: ${b}`), ...(block.length ? [`- Explained: ${EXPLAINED.trim()}`] : []),
		...seen.map((n) => `- Slow at the first try: ${n}`), "",
	].join("\n"));
}

/** The files, right before the draft: the ones scanned, and still the app of main. */
function files() {
	const { VERSION, SHA, HASHES, HASHES_CLAMAV, FILES, FILES_CLAMAV, DEFENDER, CLAMAV } = process.env;
	const problems = [];
	if (DEFENDER !== "success") problems.push(`Microsoft Defender: "${DEFENDER || "no result"}".`);
	if (CLAMAV !== "success") problems.push(`ClamAV: "${CLAMAV || "no result"}".`);
	if (problems.length) fail(problems);
	const found = fs.readdirSync("files").map((name) => ({ name, sha256: sha256(path.join("files", name)) }));
	for (const [scanner, hashes] of [["Microsoft Defender", HASHES], ["ClamAV", HASHES_CLAMAV]]) {
		const scanned = scannedFiles(hashes);
		const problem = scanned ? filesProblem(VERSION, found, scanned) : "The scan did not say clearly which files it saw.";
		if (problem) problems.push(`${scanner}: ${problem}`);
	}
	if (!(Number(FILES) > 0) || FILES !== FILES_CLAMAV) problems.push(`The scanners did not see the same app: ${FILES || "no"} files with Defender, ${FILES_CLAMAV || "no"} with ClamAV.`);
	run("git", "fetch", "--quiet", "origin", "main");
	const changed = appChanged(SHA, "FETCH_HEAD");
	if (changed) problems.push(`The app changed while this was running (${changed.split("\n").slice(0, 5).join(", ")}). Release the newer build.`);
	if (problems.length) fail(problems);
}

const step = { check, files }[process.argv[2]];
if (!step) throw new Error("Usage: node scripts/release-check.js check|files");
step();
