// SPDX-License-Identifier: GPL-3.0-only
// Says whether a report of the self-test is proof for a commit. Anything that is missing or does not fit is a no.
//
//   node scripts/self-test-report.js <report.json> [--commit <sha>] [--asar <sha256 of app.asar>]
//   (without --commit: the one of this folder. "Windows build" prints the sha256 of what it made)
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const STATES = ["approved", "failed", "inconclusive", "interrupted", "ignored", "not_supported"];
const ESSENTIAL = ["picture", "window", "smooth"];
/** The version of the diagnosis in the sources, without needing them compiled. */
const diagnosis = () => Number(/DIAGNOSIS = (\d+)/.exec(fs.readFileSync(path.join(__dirname, "../src/self-test/types.ts"), "utf8"))[1]);

/** Why it is not proof. Empty: it is. */
function problems(report, { commit, asar, version }) {
	if (!report || typeof report !== "object" || report.format !== "voids-abyss-self-test" || !report.app || !Array.isArray(report.results)) return ["It is not a report of the self-test."];
	const out = [];
	const { app, results } = report;
	if (report.diagnosis !== version) out.push(`It is of version ${report.diagnosis} of the diagnosis; the current one is ${version}.`);
	if (!app.packaged) out.push("It is of the app from the sources, not of the one that is distributed.");
	if (app.changed !== false) out.push("The app had changes that are not in a commit.");
	if (!app.commit || app.commit !== commit) out.push(`It is of commit ${app.commit ?? "unknown"}, not ${commit}.`);
	if (!/^[0-9a-f]{64}$/.test(app.asarSha256 ?? "")) out.push("It does not say which program file it tested.");
	else if (asar && app.asarSha256 !== asar.toLowerCase()) out.push("It is of another program file.");
	if (!report.finishedAt) out.push("It did not finish.");
	if (report.verdict !== "approved") out.push(`Its result is "${report.verdict}"${report.reason ? `: ${report.reason}` : ""}.`);
	// The result has to be what the parts say
	for (const r of results) {
		if (!STATES.includes(r.state)) out.push(`${r.video}/${r.check}: unknown state "${r.state}".`);
		else if (["failed", "inconclusive", "interrupted"].includes(r.state)) out.push(`${r.video}/${r.check} is "${r.state}".`);
		else if (!Array.isArray(r.rounds) || r.rounds.length !== report.roundsAsked) out.push(`${r.video}/${r.check}: rounds are missing.`);
	}
	const videos = [...new Set(results.map((r) => r.video))];
	if (!videos.some((video) => ESSENTIAL.every((check) => results.some((r) => r.video === video && r.check === check && r.state === "approved")))) out.push("No video had its picture, window and smoothness approved.");
	return out;
}

module.exports = { problems, diagnosis };
if (require.main !== module) return;

const [file, ...rest] = process.argv.slice(2);
const option = (name) => { const i = rest.indexOf(name); return i < 0 ? null : rest[i + 1]; };
if (!file) throw new Error("Usage: node scripts/self-test-report.js <report.json> [--commit <sha>] [--asar <sha256>]");
const commit = option("--commit") ?? execFileSync("git", ["rev-parse", "HEAD"], { cwd: __dirname, encoding: "utf8" }).trim(), asar = option("--asar");
let report = null;
try { report = JSON.parse(fs.readFileSync(file, "utf8")); } catch { /* said below */ }
const found = problems(report, { commit, asar, version: diagnosis() });
if (found.length) {
	console.log(`Not proof for ${commit.slice(0, 7)}:\n${found.map((p) => `- ${p}`).join("\n")}`);
	process.exit(1);
}
const left = report.results.filter((r) => r.state !== "approved").map((r) => `${r.video}/${r.check} (${r.state})`);
console.log(`Proof for ${commit.slice(0, 7)}, on that PC and that day (${report.startedAt}).${asar ? "" : " The program file was not compared: use --asar."}`);
if (left.length) console.log(`Not tested there: ${left.join(", ")}`);
