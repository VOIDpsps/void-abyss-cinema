// SPDX-License-Identifier: GPL-3.0-only
// What to look at before a push, according to what changed. It says what passed, what failed and, just
// as clearly, what was NOT looked at here. Each full output is kept in a folder of its own.
//
//   npm run check                    what changed since origin/main
//   npm run check -- look menus      also these interface tests
//   npm run check -- --since=v0.5.2  what changed since then
//   npm run check -- --interface     also the interface tests that go with the change
//
// It ends with 1 only if something failed. It does not replace Windows: the installer,
// Defender and the tests that only run there are still to be seen in "Windows build".
const { execFileSync, spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { tool } = require("./tools.js");

const root = path.resolve(__dirname, "../..");
const TEXT = /^([^/]+\.md|\.github\/[^/]+\.md|\.github\/ISSUE_TEMPLATE\/.*|docs\/.*)$/; // as paths-ignore in the workflows
/** Which interface tests go with which folder. The first that matches counts; GitHub runs all of them. */
const INTERFACE = [
	[/^src\/look\//, ["look"]], [/^src\/themes\//, ["themes"]], [/^src\/(recap|episodes)\//, ["year"]], [/^src\/details\//, ["details"]],
	[/^src\/i18n\//, ["language"]], [/^src\/(discord-card|skip|core\/Discord)/, ["card"]], [/^src\/subtitles\//, ["subtitles"]], [/^src\/sources\//, ["sources"]], [/^src\/player-menu\//, ["player"]],
	[/^src\/fork\//, ["menus", "minimize", "look"]], [/^src\/cache-folder\//, ["menus"]], [/xternalPlayer/, ["external"]],
	[/^src\/preload\/ui\/settings\//, ["menus", "language", "accessibility"]], [/^src\/(preload|main)/, ["look", "menus"]],
	[/^tests\/e2e\/([\w-]+)\.js$/, null],
];

/** Interface tests for these files. */
function interfaceFor(files, known) {
	const names = new Set();
	for (const file of files) {
		const [re, tests] = INTERFACE.find(([r]) => r.test(file)) ?? [];
		if (tests) tests.forEach((t) => names.add(t));
		else if (re && known.includes(re.exec(file)[1])) names.add(re.exec(file)[1]);
	}
	return [...names];
}

/** Options that a command gives to an npm script that already has them: `npm run x -- --y`. */
function repeatedOptions(scripts, texts) {
	const found = [];
	for (const [file, text] of Object.entries(texts)) {
		for (const [, name, rest] of text.matchAll(/npm run ([\w:.-]+) -- ([^\n;&|"']+)/g)) {
			const own = new Set((scripts[name] ?? "").match(/--?[A-Za-z][\w.-]*/g));
			for (const option of rest.match(/--?[A-Za-z][\w.-]*/g) ?? []) {
				if (own.has(option)) found.push(`${file}: "npm run ${name}" already has ${option}`);
			}
		}
	}
	return found;
}

/** npm scripts that a file asks for and package.json does not have. */
function missingScripts(scripts, texts) {
	const found = [];
	for (const [file, text] of Object.entries(texts)) {
		for (const [, name] of text.matchAll(/npm run ([\w:.-]+[\w])/g)) if (!(name in scripts) && !name.endsWith(":")) found.push(`${file}: there is no "npm run ${name}"`);
	}
	return [...new Set(found)];
}

/** PowerShell inside the workflows, with its line. Expressions of GitHub become a plain word. */
function powershellOf(workflow) {
	const found = [];
	for (const [job, { steps = [], defaults }] of Object.entries(workflow.jobs ?? {})) {
		const usual = defaults?.run?.shell ?? workflow.defaults?.run?.shell;
		for (const step of steps) if (step.run && (step.shell ?? usual) === "pwsh") found.push({ name: `${job}: ${step.name ?? step.run.split("\n")[0]}`, text: step.run.replace(/\$\{\{.*?\}\}/g, "expression") });
	}
	return found;
}

/** What the tests say, against the files that should have run. */
function readTests(lines, files) {
	const tests = lines.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
	const ran = new Set(tests.map((t) => path.basename(t.file ?? "")));
	return { passed: tests.filter((t) => t.ok && t.skip === null).length, failed: tests.filter((t) => !t.ok), skipped: tests.filter((t) => t.ok && t.skip !== null), silent: files.filter((f) => !ran.has(path.basename(f))) };
}

module.exports = { TEXT, interfaceFor, repeatedOptions, missingScripts, powershellOf, readTests };
if (require.main !== module) return;

const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const list = (text) => text.split("\n").filter(Boolean);
const logs = fs.mkdtempSync(path.join(os.tmpdir(), "check-"));
const passed = [], failed = [], unseen = [], notes = [];

/** Runs a command and keeps all it writes. Returns its own exit code. */
function run(name, command, args, env = {}) {
	return new Promise((resolve) => {
		const file = path.join(logs, `${name.replace(/[^\w-]+/g, "-")}.log`), out = fs.createWriteStream(file);
		const child = spawn(command, args, { cwd: root, env: { ...process.env, ...env }, shell: process.platform === "win32" });
		child.on("error", (err) => out.write(String(err)));
		for (const from of [child.stdout, child.stderr]) from.on("data", (d) => out.write(d));
		child.on("close", (code, signal) => out.end(() => resolve({ code: code ?? signal ?? "not started", text: fs.readFileSync(file, "utf8"), file })));
	});
}
const end = (text, lines = 15) => text.trimEnd().split("\n").slice(-lines).map((l) => `      ${l}`).join("\n");

(async () => {
	const args = process.argv.slice(2);
	const since = args.find((a) => a.startsWith("--since="))?.slice(8) ?? "origin/main";
	const base = git("merge-base", since, "HEAD");
	const changed = [...new Set([...list(git("diff", "--name-only", base)), ...list(git("ls-files", "--others", "--exclude-standard"))])];
	// Some tests ask git for the files of the project. A new one has to be there, as it will be on GitHub
	const fresh = list(git("ls-files", "--others", "--exclude-standard"));
	if (fresh.length) git("add", "--intent-to-add", "--", ...fresh);
	const app = changed.filter((f) => !TEXT.test(f));
	const scripts = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).scripts;
	const known = Object.keys(scripts).filter((s) => s.startsWith("test:e2e:")).map((s) => s.slice(9));
	const suggested = interfaceFor(app, known);
	const wanted = [...new Set([...args.filter((a) => !a.startsWith("--")), ...(args.includes("--interface") ? suggested : [])])];
	for (const name of wanted) if (!known.includes(name)) throw new Error(`There is no interface test "${name}". There are: ${known.join(", ")}`);
	console.log(`${changed.length} files changed since ${since}; full outputs in ${logs}\n`);

	// Commands and the ones who use them. Quick, and always of the whole project
	const texts = Object.fromEntries(list(git("ls-files", ".github", "scripts", "*.md", "package.json")).filter((f) => fs.existsSync(path.join(root, f)) && f !== "CHANGES.md").map((f) => [f, fs.readFileSync(path.join(root, f), "utf8")]));
	const wrong = [...repeatedOptions(scripts, texts), ...missingScripts(scripts, texts)].filter((l) => !l.startsWith("scripts/dev/check.js"));
	if (wrong.length) failed.push(`commands:\n${wrong.map((l) => `      ${l}`).join("\n")}`);
	else passed.push("commands: the npm scripts exist and get no option twice");

	const workflows = app.filter((f) => /^\.github\/workflows\/.*\.ya?ml$/.test(f) && fs.existsSync(path.join(root, f)));
	if (workflows.length) {
		const [actionlint, shellcheck] = [await tool("actionlint"), await tool("shellcheck")];
		if (!actionlint) unseen.push("workflows: actionlint is not available");
		else {
			const r = await run("workflows", actionlint, [...(shellcheck ? ["-shellcheck", shellcheck] : []), "-no-color", ...workflows], { SHELLCHECK_OPTS: "-S warning" });
			(r.code === 0 ? passed : failed).push(r.code === 0 ? `workflows: written correctly${shellcheck ? ", with their bash" : ""}` : `workflows (exit ${r.code}):\n${end(r.text, 40)}`);
			if (!shellcheck) unseen.push("workflows: the bash inside, shellcheck is not available");
		}
	}
	const pieces = app.filter((f) => f.endsWith(".ps1") && fs.existsSync(path.join(root, f))).map((f) => ({ name: f, text: fs.readFileSync(path.join(root, f), "utf8") }));
	if (workflows.length) {
		const yaml = require("js-yaml"); // comes with electron-builder
		for (const f of workflows) pieces.push(...powershellOf(yaml.load(fs.readFileSync(path.join(root, f), "utf8"))).map((p) => ({ ...p, name: `${path.basename(f)}, ${p.name}` })));
	}
	if (pieces.length) {
		const pwsh = await tool("pwsh");
		if (!pwsh) unseen.push("PowerShell: pwsh is not available");
		else {
			const file = path.join(logs, "powershell.json");
			fs.writeFileSync(file, JSON.stringify(pieces));
			const r = await run("powershell", pwsh, ["-NoProfile", "-NonInteractive", "-Command", `$bad = 0; foreach ($p in Get-Content -Raw '${file}' | ConvertFrom-Json) { $e = $null; [void][Management.Automation.Language.Parser]::ParseInput($p.text, [ref]$null, [ref]$e); foreach ($x in $e) { $bad++; "$($p.name), line $($x.Extent.StartLineNumber): $($x.Message)" } }; exit [int]($bad -gt 0)`]);
			(r.code === 0 ? passed : failed).push(r.code === 0 ? `PowerShell: ${pieces.length} pieces written correctly` : `PowerShell (exit ${r.code}):\n${end(r.text)}`);
			unseen.push("PowerShell: only how it is written. What it does on Windows is seen in the workflow that uses it");
		}
	}

	if (!app.length) notes.push("only texts or pictures of the project's page changed: nothing to compile or test, and GitHub runs nothing");
	else {
		const compiled = await run("dist", "npm", ["run", "dist"]);
		if (compiled.code !== 0) failed.push(`compile (exit ${compiled.code}):\n${end(compiled.text)}`);
		else {
			passed.push("compile");
			const files = list(git("ls-files", "--cached", "--others", "--exclude-standard", "tests/unit/*.test.js")).filter((f) => fs.existsSync(path.join(root, f)));
			const record = path.join(logs, "unit.jsonl");
			const unit = await run("unit", process.execPath, ["--test", "--test-reporter=spec", "--test-reporter-destination=stdout", `--test-reporter=${path.join(__dirname, "reporter.mjs")}`, `--test-reporter-destination=${record}`, ...files]);
			const seen = readTests(fs.existsSync(record) ? fs.readFileSync(record, "utf8") : "", files);
			if (unit.code !== 0 || seen.failed.length || seen.silent.length || !seen.passed) {
				failed.push(`unit tests (exit ${unit.code}), output in ${unit.file}:\n${[...seen.failed.map((t) => `      ${path.basename(t.file ?? "?")}: ${t.name}: ${String(t.why).split("\n")[0]}`), ...seen.silent.map((f) => `      ${f}: said nothing`)].join("\n") || end(unit.text)}`);
			} else passed.push(`unit tests: ${seen.passed} passed`);
			// A skipped one matters more when it tries something that changed
			const names = app.filter((f) => /^src\/.*\.ts$/.test(f)).map((f) => path.basename(f, ".ts"));
			for (const t of seen.skipped) {
				const text = fs.readFileSync(t.file, "utf8"), touched = names.filter((n) => text.includes(`${n}.js`));
				if (app.includes(path.relative(root, t.file))) touched.push("the test itself");
				unseen.push(`${touched.length ? "READ IT, it goes with this change" : "unit test"}: "${t.name}" is skipped on ${process.platform}${touched.length ? ` (${touched.join(", ")}; ${path.relative(root, t.file)})` : ""}`);
			}
			for (const name of wanted) {
				const build = process.env.STREMIO_WEB_BUILD ?? path.resolve(root, "../stremio-web/build");
				const [cmd, ...rest] = process.platform === "linux" ? ["xvfb-run", "-a", "-s", "-screen 0 1600x1000x24", "npm"] : ["npm"];
				const r = await run(`interface-${name}`, cmd, [...rest, "run", `test:e2e:${name}`], { STREMIO_WEB_BUILD: build });
				(r.code === 0 ? passed : failed).push(r.code === 0 ? `interface: ${name}` : `interface: ${name} (exit ${r.code}), output in ${r.file}:\n${list(r.text).filter((l) => /FAIL|Error|root without/.test(l)).slice(0, 5).map((l) => `      ${l}`).join("\n") || end(r.text, 5)}`);
			}
			const left = suggested.filter((n) => !wanted.includes(n));
			if (left.length) unseen.push(`interface tests that go with this change: ${left.join(", ")} (npm run check -- --interface). GitHub runs them`);
			if (app.some((f) => /^(package(-lock)?\.json|build\/|vendor\/|scripts\/(?!dev\/)|images\/|\.github\/workflows\/fork-windows)/.test(f))) unseen.push("the package: the installer is only made and opened on Windows");
		}
	}

	if (changed.includes("version")) {
		try {
			git("fetch", "--quiet", "upstream", "main");
			const news = list(git("log", "--oneline", "HEAD..upstream/main"));
			notes.push(news.length ? `new version with ${news.length} commits of Stremio Enhanced not brought in. Decide before preparing it:\n${news.slice(0, 15).map((l) => `      ${l}`).join("\n")}` : "new version, and nothing new in Stremio Enhanced");
		} catch { unseen.push("news of Stremio Enhanced: could not ask (git remote add upstream https://github.com/REVENGE977/stremio-enhanced)"); }
	}

	for (const [title, items] of [["PASSED", passed], ["FAILED", failed], ["NOT SEEN HERE", unseen], ["NOTE", notes]]) if (items.length) console.log(`${title}\n${items.map((i) => `  - ${i}`).join("\n")}\n`);
	process.exit(failed.length ? 1 : 0);
})().catch((err) => { console.error(err); process.exit(1); });
