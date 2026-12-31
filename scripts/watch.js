// SPDX-License-Identifier: GPL-3.0-only
// The services the app depends on, asked with the app's own code: a change in one of them shows here
// before people notice it. Prints a list in Markdown; ends with 1 when something needs a look.
// Used by .github/workflows/fork-interface.yml.
const { execFileSync } = require("child_process");
const { version } = require("../package.json");
const { SegmentFinder } = require("../dist/skip/segments.js");

const agent = `voids-abyss-cinema/${version} (weekly check)`;
const json = async (url) => {
    const r = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { "User-Agent": agent } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
};
/** Errors of the finder are silent by design, so they are kept on the side. */
const segments = async (episodes) => {
    const errors = [];
    const finder = new SegmentFinder(async (url, init) => {
        try {
            const r = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
            if (!r.ok && r.status !== 404) errors.push(`HTTP ${r.status}`);
            const end = r.headers.get("sunset") ?? r.headers.get("deprecation");
            if (end) errors.push(`says it is going away: ${end}`);
            return r;
        } catch (err) {
            errors.push(err.message);
            throw err;
        }
    }, agent);
    let found = 0;
    for (const e of episodes) found += (await finder.find({ season: 1, durationMs: 0, ...e })).length;
    if (errors.length) throw new Error([...new Set(errors)].join("; "));
    if (!found) throw new Error("answered, but with nothing to skip in well-known episodes");
};
const CHECKS = {
    "TheIntroDB (skipping in series)": () => segments(["tt0903747", "tt0944947", "tt4574334", "tt2861424"].flatMap((id) => [2, 3].map((episode) => ({ id, episode })))),
    "AniSkip (skipping in anime)": () => segments([1, 2].flatMap((episode) => ["mal:20", "mal:16498", "mal:5114"].map((id) => ({ id, episode })))),
    "Kitsu (anime from its catalog)": () => segments([1, 2, 3].map((episode) => ({ id: "kitsu:7442", episode }))),
    "Cinemeta (details of titles)": async () => {
        const { meta } = await json("https://v3-cinemeta.strem.io/meta/series/tt0903747.json");
        if (!meta?.name || !Array.isArray(meta.genres) || !Array.isArray(meta.videos)) throw new Error("the answer has another shape");
    },
    "Metahub (pictures)": async () => {
        const r = await fetch("https://images.metahub.space/background/medium/tt0903747/img", { signal: AbortSignal.timeout(20_000) });
        if (!r.ok || !/^image\//.test(r.headers.get("content-type") ?? "")) throw new Error(`HTTP ${r.status}, ${r.headers.get("content-type")}`);
    },
};

(async () => {
    const problems = [], news = [];
    for (const [name, check] of Object.entries(CHECKS)) {
        // One bad moment is not news
        const failed = await check().then(() => null, () => new Promise((r) => setTimeout(r, 20_000)).then(check).then(() => null, (err) => err.message));
        console.error(`${failed ? "FAIL" : "ok  "} ${name}${failed ? `: ${failed}` : ""}`);
        if (failed) problems.push(`- **${name}:** ${failed}`);
    }
    const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
    const commits = git("log", "--format=- %h %s", "HEAD..upstream/main").split("\n").filter(Boolean);
    if (commits.length) news.push(`${commits.length} new in Stremio Enhanced:\n${commits.slice(0, 20).join("\n")}`);
    try {
        execFileSync("npm", ["audit", "--audit-level=moderate"], { stdio: "ignore", shell: process.platform === "win32" });
    } catch {
        problems.push("- **Dependencies:** `npm audit` found a vulnerability");
    }
    try {
        const actions = require("./pinned-actions.js").ask();
        problems.push(...actions.problems);
        if (actions.news.length) news.push(`Newer actions for the workflows:\n${actions.news.join("\n")}`);
    } catch (err) {
        problems.push(`- **Actions of the workflows:** could not ask for their versions (${err.message.split("\n")[0]})`);
    }
    if (problems.length) console.log(`## Needs a look\n\n${problems.join("\n")}\n`);
    if (news.length) console.log(`## To merge\n\n${news.join("\n")}\n`);
    process.exit(problems.length || news.length ? 1 : 0);
})();
