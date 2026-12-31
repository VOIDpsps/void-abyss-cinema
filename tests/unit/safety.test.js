// SPDX-License-Identifier: GPL-3.0-only
const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const Module = require("node:module");
const os = require("node:os");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");
const data = fs.mkdtempSync(path.join(os.tmpdir(), "safety-"));
const electron = { app: { getPath: () => data, on() {} } };
const load = Module._load;
Module._load = function (request, ...rest) { return request === "electron" ? electron : load.call(this, request, ...rest); };
const TrustedPaths = require(path.join(root, "dist/utils/TrustedPaths.js")).default;
const { checkDownload } = require(path.join(root, "dist/fork/checkDownload.js"));
const { denyWhatIsNotUsed } = require(path.join(root, "dist/fork/permissions.js"));
Module._load = load;
test.after(() => fs.rmSync(data, { recursive: true, force: true }));

test("folders agreed to in an older version are still allowed", () => {
    const [yes, no] = [path.join(data, "yes"), path.join(data, "no")];
    fs.writeFileSync(path.join(data, "download-folders.json"), JSON.stringify([yes, 5]));
    assert.equal(TrustedPaths.isDownloadFolderTrusted(yes), true);
    assert.equal(TrustedPaths.isDownloadFolderTrusted(no), false);
    assert.equal(TrustedPaths.isMpvConfigTrusted(path.join(yes, "mpv.conf")), false);
    TrustedPaths.trustDownloadFolder(no);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(data, "trusted-paths.json"), "utf8")).downloadFolders, [yes, no]);
});

test("installer: runs only if it is the published one", async () => {
    const file = path.join(data, "setup.exe");
    fs.writeFileSync(file, "installer");
    const digest = `sha256:${createHash("sha256").update("installer").digest("hex")}`;
    await checkDownload(file, digest);
    await checkDownload(file, null);
    assert.ok(fs.existsSync(file));
    await assert.rejects(checkDownload(file, `sha256:${"0".repeat(64)}`));
    assert.ok(!fs.existsSync(file));
});

test("a page gets no microphone, camera or place, and keeps what the app uses", () => {
    let request, device;
    denyWhatIsNotUsed({ setPermissionRequestHandler: (f) => { request = f; }, setDevicePermissionHandler: (f) => { device = f; } });
    const ask = (permission) => { let answer; request(null, permission, (a) => { answer = a; }); return answer; };
    for (const permission of ["media", "display-capture", "geolocation", "midiSysex", "hid", "usb", "serial"]) assert.equal(ask(permission), false, permission);
    for (const permission of ["fullscreen", "clipboard-read", "clipboard-sanitized-write", "notifications", "pointerLock", "mediaKeySystem"]) assert.equal(ask(permission), true, permission);
    assert.equal(device({ deviceType: "usb" }), false);
});

test("what is remembered about the sources and the time it ends goes in the backup", () => {
    const code = fs.readFileSync(path.join(root, "src/preload/ui/settings/generalSettings.ts"), "utf8").match(/BACKUP_STORAGE_KEYS[^;]+;/)[0];
    for (const key of ["QUALITIES_KEY", "END_TIME_KEY", "CLOCK_KEY"]) assert.match(code, new RegExp(`\\b${key}\\b`));
});

test("every library that goes with the app has its license with it", () => {
    const packages = require(path.join(root, "package-lock.json")).packages;
    const notices = fs.readFileSync(path.join(root, "licenses/THIRD-PARTY.txt"), "utf8");
    for (const [dir, info] of Object.entries(packages)) {
        const full = path.join(root, dir);
        if (!dir.startsWith("node_modules") || info.dev || info.devOptional || info.optional || info.link || !fs.existsSync(full)) continue;
        const name = dir.split("node_modules/").at(-1);
        if (name === "tar") continue; // ours, only used to install, not in the app
        assert.ok(fs.readdirSync(full).some((f) => /^(licen[sc]e|copying)/i.test(f)) || notices.includes(name), `${dir} has no license`);
    }
});
