// SPDX-License-Identifier: GPL-3.0-only
// How long the app takes to open and what it uses while nothing happens. Compare two versions on
// the same machine; the numbers alone say little:
//
//   npm run dist && STREMIO_WEB_BUILD=../stremio-web/build npm run measure
const { onStremioWeb } = require("./stremio-web");

onStremioWeb(__filename, "measure", async ({ js, win, sleep, startWith, board }) => {
    const { app } = require("electron");
    const since = () => Date.now() - process.getCreationTime();
    const out = { openedMs: since() };
    await startWith({ voidWelcome: "1", currentTheme: "void:void-dark" });
    await board();
    await sleep(8000);
    const use = async (ms) => {
        const cpu = () => app.getAppMetrics().reduce((n, p) => n + (p.cpu.cumulativeCPUUsage ?? 0), 0);
        const a = cpu();
        await sleep(ms);
        return Number(((cpu() - a) / (ms / 1000) * 100).toFixed(2)); // % of one core
    };
    out.idleCpu = await use(15_000);
    out.memoryMb = Math.round(app.getAppMetrics().reduce((n, p) => n + p.memory.workingSetSize, 0) / 1024);
    win.hide();
    await sleep(3000);
    out.hiddenCpu = await use(15_000);
    console.log(`[measure] ${JSON.stringify(out)}`);
});
