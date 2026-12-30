// SPDX-License-Identifier: GPL-3.0-only
// For CI only: runs a test, again if it fails, and writes down how it went. A test that only passes
// when repeated may be a slow machine or a real defect that comes and goes, so the run shows a warning
// and scripts/release-check.js reads the record before a version can be prepared.
//
//   node scripts/retry.js [--tries 2] [--known "why this one fails now and then"] <name> -- <command...>
const { spawn } = require("child_process");
const fs = require("fs");

/**
 * What a failed try means. "behavior": the app did something else than expected. "timing": something did
 * not come in time or did not start, as on a busy machine. "known": explained in the workflow.
 */
function judge(output, known) {
	// eslint-disable-next-line no-control-regex
	const lines = output.replace(/\x1b\[[0-9;]*m/g, "").split(/\r?\n/);
	const why = (lines.find((l) => /AssertionError|\bFAIL\b/.test(l)) ?? lines.find((l) => /^(not ok|✖)|Error:/.test(l)) ?? lines.filter((l) => l.trim()).at(-1) ?? "no output").trim().slice(0, 300);
	if (known) return { kind: "known", why: `${known} (${why})` };
	return { kind: /AssertionError|ERR_ASSERTION|^(not ok|✖)/m.test(lines.join("\n")) ? "behavior" : "timing", why };
}

function run(command) {
	return new Promise((resolve) => {
		let output = "";
		const child = spawn(command.join(" "), { shell: true, stdio: ["ignore", "pipe", "pipe"] });
		for (const [from, to] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
			from.on("data", (data) => { output += data; to.write(data); });
		}
		child.on("close", (code) => resolve({ code, output }));
	});
}

async function main(argv) {
	const split = argv.indexOf("--");
	const options = argv.slice(0, split), command = argv.slice(split + 1);
	const option = (name) => { const i = options.indexOf(name); return i < 0 ? null : options.splice(i, 2)[1]; };
	const tries = Number(option("--tries") ?? 2), known = option("--known"), [name] = options;
	if (split < 0 || !name || !command.length || !(tries >= 1)) throw new Error("Usage: node scripts/retry.js [--tries 2] [--known why] <name> -- <command...>");

	const failures = [];
	let passed = false;
	for (let i = 1; i <= tries && !passed; i++) {
		const { code, output } = await run(command);
		passed = code === 0;
		if (!passed) failures.push(judge(output, known));
	}
	fs.appendFileSync(process.env.TEST_RECORD || "test-record.jsonl", `${JSON.stringify({ sha: process.env.GITHUB_SHA ?? null, name, passed, failures })}\n`);
	if (passed && failures.length) {
		const text = failures.map((f) => `${f.kind}: ${f.why}`).join(" | ");
		console.log(`::warning title=${name} passed only when repeated::${text.replace(/%/g, "%25")}`);
		if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- **${name}** passed only when repeated. ${text}\n`);
	}
	return passed ? 0 : 1;
}

module.exports = { judge };
if (require.main === module) main(process.argv.slice(2)).then((code) => process.exit(code), (err) => { console.error(err); process.exit(1); });
