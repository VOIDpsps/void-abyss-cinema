// SPDX-License-Identifier: GPL-3.0-only
// @kmamal/sdl only needs tar while it is being installed, to unpack its own release, and does not
// work with the version of node-tar that fixes its security problems (8.x). This does that one job
// with the tar of the operating system. See FORK.md, "Dependency overrides".
const { spawn } = require("child_process");
const { join } = require("path");
const { Writable } = require("stream");

exports.extract = ({ C }) => {
	// Not the tar of Git for Windows, which may come first in PATH
	const command = process.platform === "win32" ? join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe") : "tar";
	const child = spawn(command, ["-xzf", "-"], { cwd: C, stdio: ["pipe", "inherit", "inherit"], windowsHide: true });
	let failure = null;
	const done = new Promise((resolve) => {
		child.once("error", (err) => { failure = err; resolve(); });
		child.once("close", (code) => { if (code !== 0) failure ??= new Error(`tar ended with code ${code}`); resolve(); });
	});
	child.stdin.on("error", () => {}); // reported by "close"
	return new Writable({
		write(chunk, _encoding, callback) {
			if (child.stdin.write(chunk) || child.exitCode !== null) callback();
			else Promise.race([new Promise((r) => child.stdin.once("drain", r)), done]).then(() => callback());
		},
		final(callback) {
			child.stdin.end();
			done.then(() => callback(failure));
		},
	});
};
