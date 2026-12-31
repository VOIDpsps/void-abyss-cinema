// SPDX-License-Identifier: GPL-3.0-only
// Writes the reports and keeps their folder small. Nothing leaves the PC. No Electron here.
import { mkdirSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Report } from "./types";
import { words, type Words } from "./texts";

export const KEEP = { reports: 20, bytes: 5 * 1024 * 1024 };
const NAME = /^self-test-\d{8}-\d{6}\.(json|md)$/;

export const reportName = (date: Date): string => `self-test-${date.toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-")}`;

/** Takes out what could say who or where. The report has only fixed fields; this is for texts that come from other programs. */
export function scrub(text: string): string {
    return text
        .replace(/\b[a-z][a-z\d+.-]*:\/\/\S+/gi, "[address]")
        .replace(/(?:[a-z]:[\\/]|\\\\)[^"'<>|\r\n]*/gi, "[path]")
        .replace(/(^|[\s"'(=])~?\/(?:[^\s"'/]+\/)+[^\s"']*/g, "$1[path]")
        .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, "[ip]")
        .replace(/[^\s@]+@[^\s@]+/g, "[address]")
        .slice(0, 200);
}

const clean = <T>(value: T): T => (typeof value === "string" ? scrub(value) : Array.isArray(value) ? value.map(clean) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clean(v)])) : value) as T;

export function summary(report: Report, text: Words): string {
    const { app, environment: e } = report;
    const cell = (value: unknown) => String(value).replace(/\|/g, "/");
    return [
        `# ${text.title}: ${text.states[report.verdict]}`, "",
        ...(report.reason ? [cell(report.reason), ""] : []),
        `- ${text.app}: ${app.version}, commit ${app.commit ?? "?"}${app.changed ? ` (${text.changed})` : ""}${app.packaged ? "" : ` (${text.sources})`}`,
        ...(app.asarSha256 ? [`- app.asar SHA-256: \`${app.asarSha256}\``] : []),
        `- ${text.diagnosis}: ${report.diagnosis}. ${text.mode}: ${report.mode} (${report.roundsAsked}x)`,
        `- ${report.startedAt} - ${report.finishedAt ?? text.unfinished}`,
        ...(e ? [
            `- ${e.system} ${e.arch}; ${e.processor}; ${e.memoryGB} GB`,
            `- ${e.graphics.map((g) => `${g.name || `${g.vendor}:${g.device}`}${g.driver ? ` (${g.driver})` : ""}`).join("; ") || "-"}; ${e.backend}`,
            `- ${e.screens.map((s) => `${s.width}x${s.height} ${s.hz} Hz, ${Math.round(s.scale * 100)}%, HDR ${s.hdr ? text.on : text.off}`).join("; ")}; ${text.output} ${e.output.width}x${e.output.height}`,
            `- Electron ${e.electron}, Chromium ${e.chromium}, mpv ${e.mpv}, FFmpeg ${e.ffmpeg}`,
        ] : []),
        "", `| ${text.video} | ${text.check} | ${text.result} | ${text.detail} |`, "| --- | --- | --- | --- |",
        ...report.results.map((r) => `| ${r.video} | ${text.checks[r.check]}${r.kind === "approximate" ? ` (${text.approximate})` : ""} | ${text.states[r.state]} | ${cell(r.reason)} |`),
        "", `${text.notCovered}: ${report.notCovered.join(", ")}.`, "",
    ].join("\n");
}

/** Whole or not at all: a file cut in half could be read as something else. */
function write(file: string, content: string): void {
    writeFileSync(`${file}.part`, content);
    renameSync(`${file}.part`, file);
}

export function saveReport(folder: string, name: string, report: Report, lang: string): Report {
    const safe = clean(report);
    mkdirSync(folder, { recursive: true });
    write(join(folder, `${name}.json`), `${JSON.stringify(safe, null, 2)}\n`);
    write(join(folder, `${name}.md`), summary(safe, words(lang)));
    return safe;
}

/** Leaves the newest ones. Only files with the exact name of a report are touched. */
export function tidy(folder: string, keep = KEEP): void {
    const names = [...new Set(readdirSync(folder).filter((f) => NAME.test(f)).map((f) => f.replace(/\.\w+$/, "")))].sort().reverse();
    let bytes = 0;
    names.forEach((name, i) => {
        const files = [`${name}.json`, `${name}.md`].map((f) => join(folder, f));
        for (const file of files) try { bytes += statSync(file).size; } catch { /* one of the two may be missing */ }
        if (i > 0 && (i >= keep.reports || bytes > keep.bytes)) for (const file of files) rmSync(file, { force: true });
    });
}
