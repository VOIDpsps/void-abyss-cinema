// SPDX-License-Identifier: GPL-3.0-only
// The checkers that check.js uses, at exact versions (tools.json), kept outside the project. They are
// not part of the app nor of its builds. Without them the check goes on and says what it did not look at.
const { createHash } = require("crypto");
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const pinned = require("./tools.json");

const home = path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), ".cache"), "voids-abyss-cinema-tools");

/** The program, or null when this system cannot have it. */
async function tool(name) {
	const { url, sha256, bin } = pinned[name];
	const dir = path.join(home, `${name}-${sha256.slice(0, 12)}`), file = path.join(dir, bin);
	if (fs.existsSync(file)) return file;
	if (process.platform !== "linux" || process.arch !== "x64") {
		const found = spawnSync(name, ["--version"], { stdio: "ignore", shell: process.platform === "win32" });
		return found.status === 0 ? name : null;
	}
	try {
		const response = await fetch(url, { signal: AbortSignal.timeout(180_000) });
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		const data = Buffer.from(await response.arrayBuffer());
		if (createHash("sha256").update(data).digest("hex") !== sha256) throw new Error("not the expected content");
		const part = `${dir}.${process.pid}`;
		fs.mkdirSync(part, { recursive: true });
		const out = spawnSync("tar", ["-xz", "-C", part], { input: data });
		if (out.status !== 0) throw new Error(`tar: ${out.stderr}`);
		fs.chmodSync(path.join(part, bin), 0o755);
		fs.rmSync(dir, { recursive: true, force: true });
		fs.renameSync(part, dir);
		return file;
	} catch (err) {
		console.error(`${name}: ${err.message}`);
		return null;
	}
}
module.exports = { tool };
