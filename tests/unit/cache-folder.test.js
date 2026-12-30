// SPDX-License-Identifier: GPL-3.0-only
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Module = require("node:module");

const NAME = "stremio-cache";
async function setup(t, { options = [{ id: "cacheRoot", selections: [] }] } = {}) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "cache-folder-"));
    const standard = path.join(root, "standard");
    fs.mkdirSync(path.join(standard, NAME, "abc"), { recursive: true });
    fs.writeFileSync(path.join(standard, NAME, "abc", "0"), Buffer.alloc(5000));
    const values = { cacheRoot: standard, appPath: standard, cacheSize: 7 };
    const calls = [], handlers = {}, asked = [];
    const answer = { pick: null, clean: 0 };
    const frame = {};
    const win = { webContents: { mainFrame: frame } };
    const electron = {
        ipcMain: { handle: (name, fn) => (handlers[name] = fn) },
        BrowserWindow: {},
        dialog: {
            showOpenDialog: async () => ({ canceled: !answer.pick, filePaths: answer.pick ? [answer.pick] : [] }),
            showMessageBox: async (_win, o) => { asked.push(o); return { response: answer.clean }; },
        },
    };
    const load = Module._load, fetched = global.fetch;
    Module._load = function (request, ...rest) { return request === "electron" ? electron : load.call(this, request, ...rest); };
    global.fetch = async (url, init) => {
        calls.push(url.replace("http://127.0.0.1:11470", ""));
        if (answer.down) throw new Error("down");
        if (init?.body) Object.assign(values, JSON.parse(init.body));
        return { ok: true, json: async () => ({ options, values }) };
    };
    const file = path.resolve(__dirname, "../../dist/cache-folder/main.js");
    delete require.cache[file];
    const mod = require(file);
    mod.setupCacheFolder(() => win);
    t.after(() => { Module._load = load; global.fetch = fetched; delete require.cache[file]; fs.rmSync(root, { recursive: true, force: true }); });
    const call = (name, from = frame) => handlers[mod.CACHE_IPC[name]]({ senderFrame: from });
    return { root, standard, values, calls, asked, answer, call, mod };
}

test("the folder is changed, and the old cache is deleted only with a yes", async (t) => {
    const { root, standard, values, calls, asked, answer, call } = await setup(t);
    const now = await call("GET");
    assert.equal(now.folder, path.join(standard, NAME));
    assert.ok(now.isDefault && now.free > 0);

    assert.deepEqual(await call("CHOOSE"), { ok: false }, "cancelled");
    assert.equal(values.cacheRoot, standard);

    answer.pick = path.join(root, "big drive");
    fs.mkdirSync(answer.pick);
    fs.writeFileSync(path.join(answer.pick, "mine.txt"), "x");
    answer.clean = 1;
    assert.deepEqual(await call("CHOOSE"), { ok: true });
    assert.deepEqual(values, { cacheRoot: answer.pick, appPath: standard, cacheSize: 7 });
    assert.equal(asked.length, 1);
    assert.ok(fs.existsSync(path.join(standard, NAME, "abc", "0")), "kept");
    assert.equal((await call("GET")).isDefault, false);

    fs.writeFileSync(path.join(answer.pick, NAME, "piece"), "xx");
    answer.clean = 0;
    assert.deepEqual(await call("RESET"), { ok: true });
    assert.equal(values.cacheRoot, standard);
    assert.ok(calls.includes("/removeAll"));
    assert.deepEqual(fs.readdirSync(answer.pick), ["mine.txt"], "only the cache goes");
});

test("a folder that can't be used, a page that is not ours and a server that is away change nothing", async (t) => {
    const { root, standard, values, answer, call } = await setup(t);
    answer.pick = path.join(root, "file");
    fs.writeFileSync(answer.pick, "x");
    assert.match((await call("CHOOSE")).error, /can't save files/);
    answer.pick = root;
    assert.deepEqual(await call("CHOOSE", {}), { ok: false });
    assert.equal(values.cacheRoot, standard);
    answer.down = true;
    assert.match((await call("CHOOSE")).error, /did not answer/);
    assert.equal(await call("GET"), null);
});

test("nothing is offered when Stremio has its own option", async (t) => {
    const { call } = await setup(t, { options: [{ id: "cacheRoot", supportsDirectory: true, selections: [] }] });
    assert.equal(await call("GET"), null);
    assert.deepEqual(await call("CHOOSE"), { ok: false });
});

test("the old cache is left alone when the new one is the same or inside it", async (t) => {
    const { root, standard, mod } = await setup(t);
    const old = path.join(standard, NAME);
    assert.equal(await mod.isLeftover(old, root), true);
    assert.equal(await mod.isLeftover(old, standard), false);
    assert.equal(await mod.isLeftover(old, path.join(old, "new")), false);
    assert.equal(await mod.isLeftover(path.join(root, "gone"), root), false);
    const link = path.join(root, "link");
    fs.symlinkSync(old, link, "junction");
    assert.equal(await mod.isLeftover(link, root), false, "a link is not followed");
});
