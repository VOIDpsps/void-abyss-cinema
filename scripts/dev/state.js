// SPDX-License-Identifier: GPL-3.0-only
// Where the project stands, asked at the moment instead of written down, plus the short list of what
// is waiting (PENDING.md). A good start after a while away: npm run state
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "../..");
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 32 << 20 }).trimEnd();
/** One answer that does not come must not hide the others, nor look like "nothing". */
const say = (title, fn) => { let text; try { text = fn() || "none"; } catch (err) { text = `could not ask (${String(err.stderr || err.message).trim().split("\n").at(-1).slice(0, 160)})`; } console.log(`${title}: ${text}`); };

const repo = () => /github\.com[/:](.+?)(\.git)?$/.exec(run("git", "remote", "get-url", "origin").trim().replace(/\/$/, ""))[1];
const ask = (address) => JSON.parse(run("gh", "api", `repos/${repo()}/${address}`));
const few = (lines, n = 12) => (lines.length ? `${lines.length}\n${lines.slice(0, n).map((l) => `  ${l}`).join("\n")}${lines.length > n ? "\n  ..." : ""}` : "none");
const lines = (text) => text.split("\n").filter(Boolean);

say("Version in the code", () => fs.readFileSync(path.join(root, "version"), "utf8").trim());
say("Releases", () => ask("releases?per_page=5").slice(0, 3).map((r) => `${r.tag_name} ${r.draft ? "DRAFT" : `out since ${r.published_at.slice(0, 10)}`}`).join(", "));
say("Not pushed", () => { run("git", "fetch", "--quiet", "origin"); return few([...lines(run("git", "log", "--oneline", "origin/main..HEAD")), ...lines(run("git", "status", "--short"))]); });
say("On GitHub, not here", () => few(lines(run("git", "log", "--oneline", "HEAD..origin/main"))));
say("New in Stremio Enhanced", () => { run("git", "fetch", "--quiet", "upstream", "main"); return few(lines(run("git", "log", "--oneline", "HEAD..upstream/main"))); });
say("Since the last version", () => {
	const { tag_name: tag } = ask("releases/latest"); // tags of the original have the same shape, so it is asked by name
	run("git", "fetch", "--quiet", "--no-tags", "origin", `refs/tags/${tag}`);
	return few(lines(run("git", "log", "--oneline", "FETCH_HEAD..HEAD")), 20);
});
say("Last runs", () => few(ask("actions/runs?branch=main&per_page=8").workflow_runs.map((r) => `${r.created_at.slice(0, 16)} ${r.name}: ${r.conclusion ?? r.status} (${r.head_sha.slice(0, 7)})`)));
say("Open issues and pull requests", () => few(ask("issues?state=open&per_page=30").map((i) => `#${i.number} ${i.title}`)));
say("\nPENDING.md", () => `\n${fs.readFileSync(path.join(root, "PENDING.md"), "utf8").trim()}`);
