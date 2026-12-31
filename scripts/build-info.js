// SPDX-License-Identifier: GPL-3.0-only
// Runs after tsc: writes in the app which commit it was made from, for the reports of the self-test.
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const git = (...args) => execFileSync("git", args, { cwd: path.join(__dirname, ".."), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
let info = { commit: null, changed: true };
try {
	// What is outside the app does not change it
	info = { commit: git("rev-parse", "HEAD"), changed: git("status", "--porcelain", "--", "src", "assets", "scripts", "vendor", "package.json", "package-lock.json", "version", "copyComponents.js", "tsconfig.json") !== "" };
} catch { /* not a git folder: the report says that the commit is unknown */ }
fs.writeFileSync(path.join(__dirname, "..", "dist", "build.json"), `${JSON.stringify(info)}\n`);
