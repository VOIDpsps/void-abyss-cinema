// SPDX-License-Identifier: GPL-3.0-only
// Follows what GitHub runs for a commit, and speaks as soon as something fails. It never cancels:
// the other runs go on, and may show more to fix in the same go.
//
//   npm run runs                     the last commit pushed
//   npm run runs -- <commit>         another commit
//   npm run runs -- --run=<id>       one run, such as a Release
//   npm run runs -- --to-the-end     do not stop at the first failure
//   npm run runs -- --for=9          minutes to wait (9)
//
// Ends with 0: all passed. 1: something did not. 3: still running, so nothing is known yet.
// 4: GitHub runs nothing for that commit. Needs the GitHub CLI (gh).
const { execFileSync } = require("child_process");

const GOOD = "success";
const minutes = (from, to) => { const s = Math.max(0, Math.round((new Date(to) - new Date(from)) / 1000)); return `${Math.floor(s / 60)}min${String(s % 60).padStart(2, "0")}s`; };

/** What is new in these jobs since the last look. A failed step counts before its job ends. */
function look(jobs, told) {
	const news = [];
	const tell = (key, event) => { if (!told.has(key)) { told.add(key); news.push(event); } };
	for (const job of jobs) {
		for (const step of job.steps ?? []) if (step.conclusion === "failure") tell(`${job.id}/${step.number}`, { bad: true, step: true, job, text: `${job.name}: "${step.name}" failed` });
		if (job.status !== "completed" || job.conclusion === "skipped") continue;
		const bad = job.conclusion !== GOOD;
		tell(`${job.id}`, { bad, job, text: `${job.name}: ${job.conclusion} in ${minutes(job.started_at, job.completed_at)}` });
	}
	return news;
}

/** 0 only when every run has finished and passed. A run that was cancelled or skipped did not pass. */
function verdict(runs) {
	if (runs.some((r) => r.status === "completed" && r.conclusion !== GOOD)) return 1;
	return runs.every((r) => r.status === "completed") ? 0 : 3;
}

/** The lines that say why, out of a whole log. */
function reason(log, lines = 12) {
	const all = log.split("\n").map((l) => l.replace(/^\uFEFF?\S+Z /, "").replace(/\x1b\[[0-9;]*m/g, "").trimEnd()); // eslint-disable-line no-control-regex
	const at = all.findIndex((l) => /failing tests:|^\S* ?FAIL\b|AssertionError|^Error:|\] FAIL/.test(l));
	const errors = all.filter((l) => l.startsWith("##[error]")).map((l) => l.slice(9));
	return [...errors.slice(0, 5), ...(at < 0 ? [] : all.slice(at, at + lines))];
}

module.exports = { look, verdict, reason };
if (require.main !== module) return;

const run = (cmd, ...args) => execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 128 << 20 });
const repo = /github\.com[/:](.+?)(\.git)?$/.exec(run("git", "remote", "get-url", "origin").trim().replace(/\/$/, ""))[1];
/** GitHub or the network may miss one question; three in a row is a problem. */
let misses = 0;
const ask = (address) => {
	try { const answer = JSON.parse(run("gh", "api", `repos/${repo}/${address}`)); misses = 0; return answer; } catch (err) {
		if (++misses >= 3) throw err;
		return null;
	}
};
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));

(async () => {
	const args = process.argv.slice(2), option = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
	const one = option("run"), toTheEnd = args.includes("--to-the-end"), limit = Date.now() + Number(option("for") ?? 9) * 60_000;
	const commit = one ? null : run("git", "rev-parse", args.find((a) => !a.startsWith("--")) ?? "origin/main").trim();
	const told = new Set(), start = Date.now();
	let failed = 0, reasons = false, runs = [];
	for (;;) {
		const answer = ask(one ? `actions/runs/${one}` : `actions/runs?head_sha=${commit}&per_page=50`);
		if (answer) {
			// By commit, only what the push started: a Release or a scan of the same commit is another matter
			runs = one ? [answer] : answer.workflow_runs.filter((r) => r.event === "push");
			if (!runs.length && Date.now() - start > 45_000) { console.log(`GitHub runs nothing for ${commit.slice(0, 7)}.`); process.exit(4); }
			for (const r of runs) {
				if (told.has(`end ${r.id}`)) continue;
				const jobs = ask(`actions/runs/${r.id}/jobs?per_page=50`)?.jobs ?? null;
				if (!jobs) continue;
				for (const { bad, step, text, job } of look(jobs, told)) {
					console.log(`${new Date().toISOString().slice(11, 19)} ${bad ? "FAILED" : "ok    "} ${r.name}, ${text}`);
					if (!bad) {
						// Such as a test that passed only when repeated
						for (const n of ask(`check-runs/${job.id}/annotations`) ?? []) if (n.annotation_level === "warning" && !/deprecated|will be/i.test(n.message)) console.log(`         warning: ${n.title ?? ""} ${n.message.split("\n")[0]}`);
						continue;
					}
					failed ||= Date.now();
					if (step) continue; // the log comes with the job
					reasons = true;
					try { for (const l of reason(run("gh", "api", `repos/${repo}/actions/jobs/${job.id}/logs`))) console.log(`         ${l}`); } catch { console.log("         (its log is not there yet)"); }
				}
				if (r.status === "completed") told.add(`end ${r.id}`);
			}
			const code = verdict(runs), going = runs.filter((r) => r.status !== "completed").map((r) => `${r.name} (${r.id})`);
			if (runs.length && (code === 0 || !going.length)) { console.log(code === 0 ? "All passed." : "Finished, and not everything passed."); process.exit(code); }
			// The log comes when the job ends, some seconds after the step
			if (failed && !toTheEnd && (reasons || Date.now() - failed > 90_000)) { console.log(`Still running, not cancelled: ${going.join(", ")}. Follow with --to-the-end.`); process.exit(1); }
		}
		if (Date.now() > limit) { console.log(`Still running, nothing is settled: ${runs.filter((r) => r.status !== "completed").map((r) => `${r.name} (${r.id})`).join(", ")}`); process.exit(failed ? 1 : 3); }
		await sleep(12);
	}
})().catch((err) => { console.error(err.stderr || err.message); process.exit(1); });
