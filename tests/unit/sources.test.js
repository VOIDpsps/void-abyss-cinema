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

test("sources as other addons write them (their own code, and the examples StremThru tests with)", () => {
    has("[TORRENT🧲] Comet 1080p", "Deadpool 2016 BluRay 1080p DTS-ES AC3 x264-3Li.mkv\n💿 BluRay|avc|DTS Lossy|AC3|3Li\n💾 7.29 GB 🔎 DMM\n🇪🇸", { quality: "1080p", size: "7.29 GB", site: "DMM", audio: ["es"], seeds: null });
    has("[PM⬇️] Comet 2160p", "Black Snow S01 MULTi HDR 2160p WEB H265-BraD\n💿 WEB|HDR|hevc|BraD\n👤 0 💾 27.93 GB 🔎 MediaFusion|Zilean DMM", { quality: "4k", hdr: ["HDR"], seeds: 0, site: "MediaFusion, Zilean DMM", several: "multi" });
    has("Comet 1080p", "Movie 2024 1080p\nSeeders: 12 | Size: 3.1 GB\nSource: Comet|EZTV\nLanguages: en/pt", { seeds: 12, size: "3.1 GB", site: "EZTV" });
    has("MediaFusion | ElfHosted 🧲 P2P ⏳ 2160P", "🎨 DV|HDR 📺 BluRay REMUX 🎞️ hevc \n📦 35.09 GB \n🌐 English + Italian\n🔗 Torlock", { quality: "4k", hdr: ["Dolby Vision", "HDR"], size: "35.09 GB", site: "Torlock", audio: ["en", "it"] });
    has("MediaFusion | ElfHosted 🧲 RD ⚡️ 1080P", "📺 BluRay 🎞️ avc 🎵 Dolby Digital \n📦 2.43 GB / 33.48 GB \n🌐 English\n🔗 Zilean DMM", { quality: "1080p", size: "2.43 GB", site: "Zilean DMM", rest: "📺 BluRay 🎞️ avc 🎵 Dolby Digital" });
    has("⚡️ [RD]\nTorz\n2160p", "💿 WEB-DL 🎞️ HEVC\n📺 DV HDR 🎧 DDP | 5.1\n💾 9.1 GB 📦 80 GB 👤 41\n🎙️ 🇬🇧\n💬 🇧🇷 🇪🇸\n⚙️ GRP 🔍 1337x\n📄 Show.S01E01.mkv", { quality: "4k", size: "9.1 GB", seeds: 41, site: "1337x", audio: ["en"] });
    has("[P2P] AIO 1080p", "Movie.2024.1080p.WEB\n💾7.1 GB / 💾50 GB 👤12 ⚙️EZTV\n🇺🇸 / 🇧🇷 Subs / 🇫🇷 / 🇩🇪", { size: "7.1 GB", seeds: 12, site: "EZTV", audio: ["en", "pt-BR"] });
    has("AIO 2160p", "🎥 WEB-DL 🎞️ HEVC\n📦 7.1 GB 👥 88 🔍 RARBG\n🌎 English | Portuguese (Brazil) | Latino\n📝 French", { seeds: 88, site: "RARBG", audio: ["en", "pt-BR", "es-419"] });
    has("[ED ⚡] \nDebridio 4k", "Reacher.S03E07.ITA.ENG.2160p.WEB-DL.DV.HDR.mkv\n⚡ 📺 4k 💾 5.55 GB  ⚙️ RARBG\n🌐 🇬🇧|🇮🇹", { quality: "4k", site: "RARBG", audio: ["en", "it"] });
    has("🚀 ORION\n[Offcloud]", "Deadpool [2024] 2160p x265\n📺4K 💾22.8 GB 👤0 🎥h265 🔊7.1\n👂EN FR ES ☁️1337x", { quality: "4k", size: "22.8 GB", seeds: 0, site: "1337x", audio: ["en", "fr", "es"] });
    has("Peerflix 🇪🇸 4K", "Deadpool [4K UHD 2160p HEVC X265][DTS 5.1 Castellano][ES-EN]\n  👤 1 💾 20.38 GB 🌐 Peerflix", { quality: "4k", seeds: 1, audio: ["es"], site: null });
    has("Brazuca\n4k", "Interstelar.2014.1080p.BluRay.DUAL-RICKSZ\n👤 0 💾 24.42 GB ⚙️ OndeBaixa\nDual Audio / 🇺🇸 / 🇧🇷", { quality: "4k", site: "OndeBaixa", audio: ["en", "pt-BR"], several: "dual" });
    has("SK/CZ Torrents\n1080p", "Hodina zmizení / Weapons (2025)(CZ)[1080p] = CSFD 76%\n👤 76 💾 2.3 GB 🗣 SK/CZ", { quality: "1080p", audio: ["sk", "cs"] });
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
