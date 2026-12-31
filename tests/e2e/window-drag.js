// SPDX-License-Identifier: GPL-3.0-only
// Dragging the window by the title bar that the app has with "transparent window" on: the sides and
// corners of the screen, the top, and a maximized window. On Windows the real pointer is moved, so
// leave the mouse alone meanwhile; elsewhere it is simulated.
//
//   npm run dist && npm run test:e2e:window
const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const root = path.resolve(__dirname, "../..");

if (!process.versions.electron) {
    const env = { ...process.env, WINDOW_TEST_RESULT: path.join(fs.mkdtempSync(path.join(os.tmpdir(), "window-result-")), "result") };
    delete env.ELECTRON_RUN_AS_NODE;
    spawnSync(require("electron"), [__filename, "--no-stremio-server", "--test-bridge", ...(process.platform === "linux" ? ["--no-sandbox"] : [])], { stdio: "inherit", env, timeout: 180_000 });
    process.exit(fs.existsSync(env.WINDOW_TEST_RESULT) ? 0 : 1);
}

const { app, BrowserWindow, screen, session } = require("electron");
const windows = process.platform === "win32";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "window-e2e-")), userData = path.join(dir, "user");
fs.mkdirSync(userData);
process.env.APPDATA = process.env.XDG_CONFIG_HOME = dir;
app.commandLine.appendSwitch("user-data-dir", userData);
app.setPath("userData", userData);
fs.writeFileSync(path.join(userData, "player-settings.json"), JSON.stringify({ videoPlayer: "html5" }));
fs.writeFileSync(path.join(userData, "transparency"), "1");
fs.writeFileSync(path.join(userData, "window-state.json"), JSON.stringify({ x: 0, y: 0, width: 3493, height: 700, isMaximized: windows, isFullScreen: false }));

const PAGE = `<!doctype html><title>Stremio</title><body style="margin:0;background:#223"><div id="app"><div class="route-container"><div class="route-content" style="height:460px"></div></div></div>`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, label, ms = 20_000) {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await Promise.resolve().then(fn).catch(() => false)) return;
    throw new Error(`Timed out waiting for ${label}`);
}

/** down(), up() and to(point), in the units of Electron. */
function pointer(win) {
    if (windows) {
        const ps = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "-"], { stdio: ["pipe", "pipe", "inherit"] });
        const say = (line) => new Promise((done) => {
            const listen = (d) => { if (String(d).includes("ready")) { ps.stdout.off("data", listen); done(); } };
            ps.stdout.on("data", listen);
            ps.stdin.write(`${line}; Write-Output ready\n`);
        });
        const started = say(`Add-Type -Name U -Namespace W -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, uint d, int e);'; [void][W.U]::SetProcessDPIAware()`);
        const at = (p) => { const q = screen.dipToScreenPoint(p); return `[void][W.U]::SetCursorPos(${q.x}, ${q.y})`; };
        return {
            to: async (p) => { await started; await say(at(p)); await sleep(40); },
            down: async () => { await say("[W.U]::mouse_event(2, 0, 0, 0, 0)"); await sleep(80); },
            up: async () => { await say("[W.U]::mouse_event(4, 0, 0, 0, 0)"); await sleep(700); },
            close: () => ps.kill(),
        };
    }
    let p = { x: 0, y: 0 }, held = false;
    screen.getCursorScreenPoint = () => p;
    const send = (type) => {
        const b = win.getBounds();
        win.webContents.sendInputEvent({ type, x: p.x - b.x, y: p.y - b.y, globalX: p.x, globalY: p.y, button: "left", clickCount: 1, modifiers: held ? ["leftButtonDown"] : [] });
    };
    return {
        to: async (q) => { p = q; send("mouseMove"); await sleep(60); },
        down: async () => { held = true; send("mouseDown"); await sleep(80); },
        up: async () => { held = false; send("mouseUp"); await sleep(500); },
        close: () => {},
    };
}

app.whenReady().then(async () => {
    session.defaultSession.protocol.handle("https", (r) => (new URL(r.url).host === "web.stremio.com" ? new Response(PAGE, { headers: { "Content-Type": "text/html" } }) : new Response("", { status: 404 })));
    let win;
    await until(() => (win = BrowserWindow.getAllWindows()[0]), "window");
    await until(() => win.webContents.executeJavaScript(`!!document.querySelector(".title-bar")`), "title bar");
    const step = async (what, fn) => { await fn(); console.log(`[window] PASS ${what}`); };
    const mouse = pointer(win);
    win.show(); win.focus();
    if (windows) win.setAlwaysOnTop(true); // the machine of the tests has other windows open
    await win.webContents.executeJavaScript(`window.__seen = []; for (const t of ["mousedown", "mousemove", "mouseup", "blur"]) window.addEventListener(t, (e) => { if (t !== "mousemove" || __seen.at(-1)?.[0] !== t) __seen.push([t, e.screenX, e.screenY, e.target.className ?? ""]); }, true); 0`);
    await sleep(1000);
    const { bounds, workArea } = screen.getPrimaryDisplay();
    console.log(`[window] screen ${JSON.stringify(bounds)}, without the taskbar ${JSON.stringify(workArea)}`);
    const start = { x: 150, y: 120, width: 700, height: 480 };
    const near = (box, why) => { const b = win.getBounds(); for (const k of ["x", "y", "width", "height"]) assert.ok(Math.abs(b[k] - box[k]) <= 2, `${why}: ${JSON.stringify(b)} instead of ${JSON.stringify(box)}`); };
    /** Presses the title bar at this part of its width and goes there in a few steps. */
    const drag = async (part, to, drop = true) => {
        const b = win.getBounds(), from = { x: Math.round(b.x + b.width * part), y: b.y + 15 };
        await mouse.to(from); await mouse.down();
        for (let i = 1; i <= 6; i++) await mouse.to({ x: Math.round(from.x + (to.x - from.x) * i / 6), y: Math.round(from.y + (to.y - from.y) * i / 6) });
        if (drop) await mouse.up();
    };
    const middle = { x: bounds.x + Math.round(bounds.width / 2), y: bounds.y + Math.round(bounds.height / 2) };
    const half = Math.floor(workArea.width / 2);

    /** Takes hold of the right side of the window, a bit inside of it, and goes to this x. */
    const pull = async (x) => {
        const b = win.getBounds(), y = b.y + Math.round(b.height / 2), from = b.x + b.width - 2;
        await mouse.to({ x: from, y }); await mouse.down();
        for (let i = 1; i <= 8; i++) await mouse.to({ x: Math.round(from + (x - from) * i / 8), y });
        await mouse.up();
    };
    if (windows) await step("opened maximized, as it was left: its sides cannot be pulled, and it comes loose with a size that fits", async () => {
        near(workArea, "maximized at the start");
        await pull(300);
        near(workArea, "pulled while maximized");
        await drag(0.5, middle);
        const b = win.getBounds();
        assert.ok(b.width <= workArea.width && b.height <= workArea.height, `wider than the screen: ${JSON.stringify(b)}`);
    });
    win.setBounds(start);
    await sleep(400);
    if (windows) await step("pulling a side: it changes the size, but not to a strip", async () => {
        await pull(start.x + 600);
        assert.ok(Math.abs(win.getBounds().width - 600) <= 6, JSON.stringify(win.getBounds()));
        await pull(start.x + 60);
        const b = win.getBounds();
        assert.ok(b.width >= 480 && b.width < 560 && b.x === start.x, JSON.stringify(b));
        win.setBounds(start);
        await sleep(400);
    });
    await step("moving it does not change its size", async () => {
        await drag(0.3, { x: start.x + 0.3 * start.width + 60, y: start.y + 75 });
        near({ ...start, x: start.x + 60, y: start.y + 60 }, "moved");
    });
    await step("the left side: preview, then half of the screen", async () => {
        await drag(0.3, { x: bounds.x, y: middle.y }, false);
        await until(() => BrowserWindow.getAllWindows().length === 2, "preview", 3000);
        assert.ok(Math.abs(BrowserWindow.getAllWindows().find((w) => w !== win).getBounds().width - half) <= 2);
        await mouse.up();
        assert.equal(BrowserWindow.getAllWindows().length, 1, "the preview is gone");
        near({ x: workArea.x, y: workArea.y, width: half, height: workArea.height }, "left half");
    });
    await step("away from the side it has its size again", async () => {
        await drag(0.3, middle);
        const b = win.getBounds();
        assert.ok(Math.abs(b.width - start.width) <= 2 && Math.abs(b.height - start.height) <= 2, JSON.stringify(b));
    });
    await step("the right side and a corner", async () => {
        await drag(0.3, { x: bounds.x + bounds.width - 1, y: middle.y });
        near({ x: workArea.x + half, y: workArea.y, width: workArea.width - half, height: workArea.height }, "right half");
        await drag(0.3, middle);
        await drag(0.3, { x: bounds.x, y: bounds.y + 2 });
        near({ x: workArea.x, y: workArea.y, width: half, height: Math.floor(workArea.height / 2) }, "corner");
        await drag(0.3, middle);
    });
    // Without a window manager (the Linux of the tests) nothing can be maximized
    if (windows) await step("the top maximizes it, and dragging it down makes it loose", async () => {
        await drag(0.3, { x: middle.x, y: bounds.y });
        await until(() => win.isMaximized(), "maximized", 5000);
        near(workArea, "maximized");
        await sleep(500);
        await drag(0.5, middle);
        assert.ok(!win.isMaximized(), "still maximized");
        const b = win.getBounds();
        assert.ok(Math.abs(b.width - start.width) <= 2 && Math.abs(b.height - start.height) <= 2, JSON.stringify(b));
        assert.ok(b.x < middle.x && middle.x < b.x + b.width && b.y <= middle.y && middle.y < b.y + 41, `under the pointer: ${JSON.stringify(b)}`);
        // And again, to be sure that nothing stays stuck
        await drag(0.3, { x: bounds.x, y: middle.y });
        near({ x: workArea.x, y: workArea.y, width: half, height: workArea.height }, "left half after it");
    });
    mouse.close();
}).catch(async (e) => {
    const win = BrowserWindow.getAllWindows().at(-1);
    console.error("[window] what the page saw:", JSON.stringify(await win.webContents.executeJavaScript("window.__seen").catch(String)), "pointer:", JSON.stringify(screen.getCursorScreenPoint()), "window:", JSON.stringify(win.getBounds()), "scale:", screen.getPrimaryDisplay().scaleFactor, "focused:", win.isFocused(), "visible:", win.isVisible());
    throw e;
}).then(() => fs.writeFileSync(process.env.WINDOW_TEST_RESULT, "passed"), (e) => console.error("[window] FAIL", e)).finally(() => app.exit(0));
require(path.join(root, "dist/main.js"));
