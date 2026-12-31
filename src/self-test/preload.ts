// SPDX-License-Identifier: GPL-3.0-only
// The window of the self-test. It is built here, apart from the page: the page has no script at all.
import { ipcRenderer } from "electron";
import { setupMpvShellBridge } from "../preload/ui/mpvShellBridge";
import { CHANNEL, type Answers, type Info, type Progress } from "./channels";
import { words } from "./texts";
import type { Report } from "./types";

setupMpvShellBridge(); // receives and draws the frames, as in the normal app

function element<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...children);
    return el;
}

/** Whether the graphics card decodes it, as told by the browser engine and not by mpv. */
async function cardDecodes({ codecs, size: [codedWidth, codedHeight] }: Info["videos"][number]): Promise<boolean | null> {
    try {
        return Boolean((await VideoDecoder.isConfigSupported({ codec: codecs, codedWidth, codedHeight, hardwareAcceleration: "prefer-hardware" })).supported);
    } catch { return null; }
}

async function hasSound(): Promise<boolean | null> {
    try { return (await navigator.mediaDevices.enumerateDevices()).some((d) => d.kind === "audiooutput"); } catch { return null; }
}

function table(report: Report, text: ReturnType<typeof words>): HTMLElement {
    const row = (tag: "th" | "td", ...cells: (Node | string)[]) => element("tr", {}, ...cells.map((c) => element(tag, {}, c)));
    return element("table", {}, row("th", text.video, text.check, text.result, text.detail), ...report.results.map((r) =>
        row("td", r.video, `${text.checks[r.check]}${r.kind === "approximate" ? ` (${text.approximate})` : ""}`, element("span", { className: r.state, textContent: text.states[r.state] }), r.reason)));
}

async function show(): Promise<void> {
    const info = await ipcRenderer.invoke(CHANNEL.INFO) as Info | null;
    if (!info) return;
    const text = words(info.lang);
    document.documentElement.lang = /^pt/i.test(info.lang) ? "pt-BR" : "en";
    const outcome = element("section");
    outcome.setAttribute("aria-live", "polite");
    const select = element("select", { id: "video" }, ...info.videos.map((v) => element("option", { value: v.id, textContent: v.id })));
    const button = (id: string, label: string, click: () => void) => element("button", { id, type: "button", textContent: label, onclick: click });
    const main = element("main", {},
        element("h1", { textContent: text.title }), element("p", { textContent: info.available ? text.intro : text.unavailable }),
        ...(info.available ? [element("div", { className: "row" }, button("quick", text.quick, () => void start("quick")), button("complete", text.complete, () => void start("complete")),
            element("label", { htmlFor: "video", textContent: text.one }), select, button("one", text.run, () => void start(select.value)))] : []),
        outcome, element("p", { textContent: text.again }));
    const now = element("span"), bar = element("progress", { max: 1, value: 0 });
    bar.setAttribute("aria-label", text.title);
    let cancelled = false; // "Stop" also works before the run has begun
    const stop = () => { cancelled = true; ipcRenderer.send(CHANNEL.STOP); };
    const footer = element("footer", { hidden: true }, bar, now, button("stop", text.stop, stop));
    document.body.append(main, footer);
    ipcRenderer.on(CHANNEL.PROGRESS, (_event, { text: what, part }: Progress) => { now.textContent = what; bar.value = part; });
    window.addEventListener("keydown", (event) => { if (event.key === "Escape") stop(); });

    async function start(mode: string): Promise<void> {
        if (!footer.hidden) return;
        cancelled = false;
        now.textContent = text.preparing;
        bar.value = 0;
        main.hidden = true;
        footer.hidden = false;
        footer.querySelector("button")?.focus();
        const decodes = Object.fromEntries(await Promise.all(info!.videos.map(async (v) => [v.id, await cardDecodes(v)] as const)));
        const answers: Answers = { decodes, sound: await hasSound() };
        const report = cancelled ? null : await ipcRenderer.invoke(CHANNEL.START, mode, answers).catch(() => null) as Report | null;
        main.hidden = false;
        footer.hidden = true;
        if (!report) return;
        outcome.replaceChildren(
            element("p", { id: "verdict", className: `verdict ${report.verdict}`, textContent: text.states[report.verdict] }),
            ...(report.reason ? [element("p", { textContent: report.reason })] : []), table(report, text),
            element("div", { className: "row", style: "margin-top:16px" } as never, button("folder", text.folder, () => ipcRenderer.send(CHANNEL.FOLDER))));
        main.querySelector<HTMLElement>("#quick")?.focus();
    }
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => void show(), { once: true });
else void show();
