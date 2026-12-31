// SPDX-License-Identifier: GPL-3.0-only
// The actions of the workflows are fixed by commit, because a tag such as v7 can be moved to other code.
// The price is that nothing updates by itself, so the weekly check (scripts/watch.js) asks here.
//
//   node scripts/pinned-actions.js    says what is newer, with the line to write
//
// Before taking a newer one: read what changed, and let it be out for a week or so.
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const FOLDER = path.join(__dirname, "..", ".github", "workflows");
/** Every "uses" of the workflows, except our own files. */
function uses(texts) {
	return Object.entries(texts).flatMap(([file, text]) => [...text.matchAll(/^\s*(?:- )?uses:\s*([^\s#]+)(?:\s*#\s*(\S+))?/gm)]
		.filter(([, what]) => !what.startsWith("./"))
		.map(([, what, version]) => { const [action, ref] = what.split("@"); return { file, action, repo: action.split("/").slice(0, 2).join("/"), ref, version: version ?? null }; }));
}
/** The ones that are not a whole commit with its version beside it. */
const loose = (list) => list.filter((u) => !/^[0-9a-f]{40}$/.test(u.ref ?? "") || !/^v\d+\.\d+\.\d+$/.test(u.version ?? "")).map((u) => `${u.file}: ${u.action}@${u.ref ?? ""} ${u.version ?? "(no version)"}`);

/** `git ls-remote --tags`: version → commit. An annotated tag has two lines, and the one with ^{} is the commit. */
function versions(text) {
	const found = new Map();
	for (const [, commit, tag, peeled] of text.matchAll(/^([0-9a-f]{40})\s+refs\/tags\/(v\d+\.\d+\.\d+)(\^\{\})?$/gm)) if (peeled || !found.has(tag)) found.set(tag, commit);
	return found;
}
const order = (a, b) => { const [x, y] = [a, b].map((v) => v.slice(1).split(".").map(Number)); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };

/** `problems`: the version no longer means the commit we use. `news`: there is a newer one. */
function compare(list, tagsOf) {
	const problems = [], news = [];
	for (const { repo, ref, version } of new Map(list.map((u) => [`${u.repo}@${u.ref}`, u])).values()) {
		const tags = tagsOf(repo);
		if (tags.get(version) !== ref) problems.push(`- **${repo}:** ${version} is now ${tags.get(version) ?? "nowhere"}, and we use ${ref}`);
		const latest = [...tags.keys()].sort(order).at(-1);
		if (latest && order(latest, version) > 0) news.push(`- ${repo} ${version} → \`${repo}@${tags.get(latest)} # ${latest}\``);
	}
	return { problems, news };
}
const read = () => Object.fromEntries(fs.readdirSync(FOLDER).filter((f) => /\.ya?ml$/.test(f)).map((f) => [f, fs.readFileSync(path.join(FOLDER, f), "utf8")]));
const ask = () => {
	const known = new Map();
	return compare(uses(read()), (repo) => {
		if (!known.has(repo)) known.set(repo, versions(execFileSync("git", ["ls-remote", "--tags", `https://github.com/${repo}`], { encoding: "utf8", timeout: 30_000 })));
		return known.get(repo);
	});
};

module.exports = { uses, loose, versions, compare, read, ask };
if (require.main === module) {
	const { problems, news } = ask();
	console.log([...problems, ...news].join("\n") || "Every action is at its newest version.");
	process.exitCode = problems.length ? 1 : 0;
}
