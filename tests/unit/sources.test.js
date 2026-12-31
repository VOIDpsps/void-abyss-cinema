// SPDX-License-Identifier: GPL-3.0-only
// What is read from the text of the addons. The first ones are as Torrentio writes them.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { bySeeds, readSource } = require("../../dist/sources/read.js");
const has = (name, description, expected) => {
    const found = readSource(name, description);
    for (const [k, v] of Object.entries(expected)) assert.deepEqual(found[k], v, `${k} of ${name} / ${description}`);
};

test("sources as Torrentio writes them", () => {
    has("Torrentio\n4k", "Foundation 2021 S03E04 The Stress of Her Regard 2160p ATVP WEB-DL DDP5 1 At\n👤 0 💾 7.25 GB ⚙️ ThePirateBay", { quality: "4k", hdr: [], seeds: 0, size: "7.25 GB", site: "ThePirateBay", audio: [], several: null, rest: "Foundation 2021 S03E04 The Stress of Her Regard 2160p ATVP WEB-DL DDP5 1 At" });
    has("Torrentio\n4k", "Foundation.S03E04.MULTi.2160p.WEBRiP.x265-KAF\n👤 0 💾 1.81 GB ⚙️ EXT\nMulti Audio", { quality: "4k", several: "multi", site: "EXT", rest: "Foundation.S03E04.MULTi.2160p.WEBRiP.x265-KAF" });
    has("Torrentio\n1080p DV | HDR", "Foundation.S03E02-06.1080p.ATVP.WEB-DL.ITA-ENG.DDP5.1.Atmos.DV.HDR.H.265-G66\nFoundation.S03E04.The.Stress.of.Her.Regard.1080p.ATVP.WEB-DL.DDP5.1.Atmos.DV.HDR.H.265-G66.mkv\n👤 2 💾 2.57 GB ⚙️ 1337x\n🇬🇧 / 🇮🇹", { quality: "1080p", hdr: ["Dolby Vision", "HDR"], seeds: 2, size: "2.57 GB", site: "1337x", audio: ["en", "it"] });
    has("Torrentio\n1080p", "Foundation (2021) S03 (1080p ATVP WEB-DL x265 10bit EAC3 5.1 Silence) [QxR]\nFoundation (2021) - S03E04.mkv\n👤 310 💾 1.62 GB ⚙️ 1337x", { quality: "1080p", hdr: [], seeds: 310 });
    has("Torrentio\n1080p", "Foundation.2021.S03.1080p.x265-ELiTE\n👤 140 💾 739.29 MB ⚙️ 1337x", { size: "739.29 MB", seeds: 140 });
});

test("quality: the name wins, and a recording of a cinema is not 1080p", () => {
    has("Addon 720p", "Movie 2024 1080p", { quality: "720p" });
    has("Addon", "Movie.2024.1440p.WEB", { quality: "1440p" });
    has("Addon", "Movie.2024.DVDRip.x264", { quality: "sd" });
    has("Addon", "Movie.2024.1080p.HDCAM.x264", { quality: "cam" });
    has("Torrentio\nCAM", "Movie 2024", { quality: "cam" });
    has("Addon", "Movie.2024.1080p.TS.x264", { quality: "cam" });
    has("Addon", "Movie.2024.1080p.WEB.ts", { quality: "1080p" });
    has("Netflix", "Subscription", { quality: "other", seeds: null, size: null, rest: "Subscription" });
});

test("HDR is only what says HDR", () => {
    has("A 4k", "Movie.2024.2160p.HDR10+.DoVi", { hdr: ["Dolby Vision", "HDR10+"] });
    has("A 4k", "Movie.2024.2160p.HDR10Plus", { hdr: ["HDR10+"] });
    has("A 720p", "Movie.2024.HDRip.DVDRip.SDR", { hdr: [] });
});

test("audio: from the flags and the release, not from the title or the subtitles", () => {
    has("A", "The.Italian.Job.2003.1080p.BluRay", { audio: [] });
    has("A", "The.Italian.Job.2003.ITALIAN.1080p", { audio: ["it"] });
    has("A", "Movie.2024.1080p.WEB.ENG.SUB.ITA", { audio: ["en"] });
    has("A", "Movie.2024.1080p.MULTi-SUBS.x264", { audio: [], several: null });
    has("A", "Filme 2024 1080p Dublado\n🇵🇹", { audio: ["pt-BR"] });
    has("A", "Filme 2024 1080p Legendado", { audio: [] });
    has("A", "Movie 2024 Dual Audio\n🇲🇽/🇯🇵", { audio: ["es-419", "ja"], several: "dual" });
});

test("numbers: thousands, other words, and speeds that are not sizes", () => {
    has("A", "Movie 2024 👤 1,234 💾 1,5 GB", { seeds: 1234, size: "1.5 GB" });
    has("A", "Movie 2024\nSeeders: 12 | 10 Mbps | 3.1 GiB", { seeds: 12, size: "3.1 GB" });
});

test("order: most people first, unknown after them, nobody at the end", () => {
    const list = [0, null, 3, 310, 0, 1].map((seeds, at) => ({ seeds, at }));
    assert.deepEqual(list.sort(bySeeds).map((s) => s.seeds), [310, 3, 1, null, 0, 0]);
    assert.ok(list.at(-2).at < list.at(-1).at, "the same number keeps the order of the addon");
});
