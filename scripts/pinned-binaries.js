// SPDX-License-Identifier: GPL-3.0-only
// Puts the exact libmpv and ANGLE of pinned-binaries.json in resources/libmpv/win-x64. The original's
// bundle-libmpv.js takes whatever is the latest on the day of the build; it leaves files that are
// already there alone, so this runs before it. The mpv builds are deleted by their author after some
// weeks: from then on the same files come out of the installer of our release that already has them.
const { createHash } = require("crypto");
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const { fallback, ...pinned } = require("./pinned-binaries.json");
const out = path.join(__dirname, "..", "resources", "libmpv", "win-x64");
const sha256 = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const missing = () => Object.keys(pinned).filter((name) => {
	const file = path.join(out, name);
	return !fs.existsSync(file) || sha256(file) !== pinned[name].sha256;
});

function files(dir) {
	return fs.readdirSync(dir, { withFileTypes: true, recursive: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));
}

function extract(archive, dir) {
	for (const bin of [process.env.SEVEN_ZIP, "7z", "7za", "C:\\Program Files\\7-Zip\\7z.exe"].filter(Boolean)) {
		if (spawnSync(bin, ["x", "-y", `-o${dir}`, archive], { stdio: "ignore" }).status === 0) return;
	}
	throw new Error("7-Zip (7z) could not unpack it, or is not installed");
}

async function take(url) {
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pinned-"));
	try {
		console.log(`[pinned] ${url}`);
		const response = await fetch(url);
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		const archive = path.join(tmp, "archive");
		fs.writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
		extract(archive, path.join(tmp, "a"));
		const app = files(path.join(tmp, "a")).find((f) => path.basename(f) === "app-64.7z"); // inside our installer
		if (app) extract(app, path.join(tmp, "a", "app"));
		for (const file of files(path.join(tmp, "a"))) {
			const name = path.basename(file);
			if (pinned[name] && sha256(file) === pinned[name].sha256) fs.copyFileSync(file, path.join(out, name));
		}
	} finally {
		fs.rmSync(tmp, { recursive: true, force: true });
	}
}

(async () => {
	fs.mkdirSync(out, { recursive: true });
	for (const url of [...new Set(Object.values(pinned).map((p) => p.from)), fallback]) {
		const wanted = missing();
		if (!wanted.length) break;
		if (url !== fallback && !wanted.some((name) => pinned[name].from === url)) continue;
		await take(url).catch((err) => console.warn(`[pinned] ${err.message}`));
	}
	const left = missing();
	if (left.length) throw new Error(`Not found with the expected content: ${left.join(", ")}. See FORK.md, "Pinned binaries".`);
	console.log(`[pinned] ready: ${Object.keys(pinned).join(", ")}`);
})().catch((err) => {
	console.error(err.message);
	process.exit(1);
});
