// SPDX-License-Identifier: GPL-3.0-only
// What the addons write about a source, in its name and description: there is no other place that has it.
export const QUALITIES = ["4k", "1440p", "1080p", "720p", "sd", "cam", "other"] as const;
export type Quality = (typeof QUALITIES)[number];

export interface Source {
    quality: Quality;
    /** "Dolby Vision", "HDR10+", "HDR"... Empty when nothing is said about it. */
    hdr: string[];
    /** People sharing it. Null: not a torrent, or not said. */
    seeds: number | null;
    size: string | null;
    /** The site it comes from, as the addon says it. */
    site: string | null;
    /** Language codes. */
    audio: string[];
    /** Several languages, without saying which. */
    several: "multi" | "dual" | null;
    /** The description without what is above; empty when there was nothing else. */
    rest: string;
}

const RESOLUTIONS: [Quality, RegExp][] = [
    ["4k", /\b(?:2160[pi]|4k|uhd|3840 ?x ?\d{4})\b/i],
    ["1440p", /\b(?:1440[pi]|2k|qhd|2560 ?x ?\d{4})\b/i],
    ["1080p", /\b(?:1080[pi]|fhd|1920 ?x ?\d{3,4})\b/i],
    ["720p", /\b(?:720[pi]|1280 ?x ?\d{3})\b/i],
    ["sd", /\b(?:576[pi]|540p|480[pi]|360p|240p|dvd ?rip)\b/i],
];
// A recording of the screen of a cinema says 1080p too. The short names only count in capitals: "ts" is also a file
const CAMERA = /\b(?:hd ?cam|cam ?rip|hd ?ts|hd ?tc|telesync|telecine)\b/i, CAMERA_SHORT = /\b(?:CAM|TS|TC)\b/;

const SEEDS = /(?:[👤👥🌱]\uFE0F?\s*|\bseed(?:er)?s?\s*:?\s*)(\d[\d.,]*)/iu;
const SIZE = /(\d+(?:[.,]\d+)?)\s*([KMGT])i?B\b/i, SIZE_MARKED = new RegExp(`💾\\s*${SIZE.source}`, "iu");
const SITE = /[⚙🔎🔍🔗]\uFE0F?\s*([^\n\p{Extended_Pictographic}\p{Regional_Indicator}]{2,40})/u;
const FLAG = /\p{Regional_Indicator}{2}/gu;

const COUNTRIES: Record<string, string> = {
    GB: "en", US: "en", CA: "en", AU: "en", BR: "pt-BR", PT: "pt", ES: "es", MX: "es-419", AR: "es-419", FR: "fr", DE: "de", IT: "it", JP: "ja", KR: "ko",
    CN: "zh", TW: "zh", HK: "zh", RU: "ru", IN: "hi", PL: "pl", NL: "nl", SE: "sv", NO: "no", DK: "da", FI: "fi", TR: "tr", GR: "el", HU: "hu", CZ: "cs",
    SK: "sk", RO: "ro", BG: "bg", RS: "sr", HR: "hr", SI: "sl", UA: "uk", IL: "he", SA: "ar", AE: "ar", IR: "fa", TH: "th", VN: "vi", ID: "id", MY: "ms",
    LT: "lt", LV: "lv", EE: "et",
};
// In capitals, as releases write them, and only after the title: "The Italian Job" says nothing about the audio
const WORDS: [string, RegExp][] = [
    ["en", /\b(?:ENG|ENGLISH)\b/], ["pt-BR", /\b(?:PT ?BR|DUBLADO|PORTUGUESE BR)\b/i], ["pt", /\b(?:POR|PORTUGUESE)\b/], ["es-419", /\b(?:LATINO|LAT)\b/],
    ["es", /\b(?:SPA|ESP|SPANISH|CASTELLANO)\b/], ["it", /\b(?:ITA|ITALIAN)\b/], ["fr", /\b(?:FRE|FRA|FRENCH|TRUEFRENCH|VFF|VFQ|VF2)\b/],
    ["de", /\b(?:GER|DEU|GERMAN)\b/], ["ja", /\b(?:JAP|JPN|JAPANESE)\b/], ["ko", /\b(?:KOR|KOREAN)\b/], ["zh", /\b(?:CHI|CHINESE|MANDARIN)\b/],
    ["ru", /\b(?:RUS|RUSSIAN)\b/], ["hi", /\b(?:HIN|HINDI)\b/], ["pl", /\b(?:POL|POLISH)\b/], ["tr", /\b(?:TUR|TURKISH)\b/], ["uk", /\b(?:UKR|UKRAINIAN)\b/],
];
const SUBTITLES = /\b(?:multi ?)?(?:e?subs?|subbed|subtitles?|legendas?|legendado)\b[ :-]*(?:[A-Z]{3}\b[ ,&+-]*)*/gi;
const AFTER_TITLE = /\b(?:(?:19|20)\d\d|S\d{1,2} ?E?\d*|\d{3,4}p)\b/i;

const wholeNumber = (text: string): number => Number(text.replace(/[.,](?=\d{3}\b)/g, "").replace(/[.,].*$/, ""));
const country = (flag: string): string => [...flag].map((c) => String.fromCharCode(c.codePointAt(0)! - 0x1f1e6 + 65)).join("");

function audioOf(lines: string[], flags: string[]): string[] {
    const found = new Set(flags.map((f) => COUNTRIES[country(f)]).filter(Boolean));
    for (const line of lines) {
        const at = line.search(AFTER_TITLE);
        const release = (at < 0 ? "" : line.slice(at)).replace(SUBTITLES, " ");
        for (const [code, word] of WORDS) if (word.test(release)) found.add(code);
    }
    if (found.has("pt-BR")) found.delete("pt");
    return [...found];
}

export function readSource(name: string, description: string): Source {
    const plain = (text: string) => text.replace(/[._]/g, " ");
    const both = `${name}\n${description}`, words = plain(both), lines = plain(description).split("\n");
    const quality = CAMERA.test(words) || CAMERA_SHORT.test(plain(name)) || lines.some((l) => CAMERA_SHORT.test(l.slice(Math.max(l.search(AFTER_TITLE), 0)))) ? "cam"
        : RESOLUTIONS.find(([, r]) => r.test(plain(name)))?.[0] ?? firstIn(words) ?? "other";
    const hdr: string[] = [];
    if (/\b(?:DV|DoVi)\b/.test(words) || /\bdolby ?-?vision\b/i.test(words)) hdr.push("Dolby Vision");
    if (/\bHDR10(?:\+|P\b|Plus\b)/i.test(words)) hdr.push("HDR10+");
    else if (/\b(?:HDR(?:10)?|HLG)\b/i.test(words)) hdr.push("HDR");

    const seeds = SEEDS.exec(both), size = SIZE_MARKED.exec(both) ?? SIZE.exec(both), site = SITE.exec(description);
    const rest = description.replace(new RegExp(SEEDS.source, "giu"), "").replace(SIZE_MARKED, "").replace(SITE, "").replace(FLAG, "").replace(/\b(?:multi|dual) audio\b/gi, "")
        .split("\n").map((l) => l.replace(/^[\s/|·]+|[\s/|·]+$/g, "")).filter((l) => /[\p{L}\p{N}]/u.test(l)).join("\n");
    return {
        quality, hdr,
        seeds: seeds ? wholeNumber(seeds[1]) : null,
        size: size ? `${size[1].replace(",", ".")} ${size[2].toUpperCase()}B` : null,
        site: site?.[1].trim() || null,
        audio: audioOf(lines, both.match(FLAG) ?? []),
        several: /\bmulti\b(?![ -]?subs?\b)/i.test(words) ? "multi" : /\bdual\b/i.test(words) ? "dual" : null,
        rest,
    };
}

/** The resolution that is written first: a name may have more than one. */
function firstIn(text: string): Quality | undefined {
    return RESOLUTIONS.map(([q, r]) => [q, text.search(r)] as const).filter(([, at]) => at >= 0).sort((a, b) => a[1] - b[1])[0]?.[0];
}

/** Most people sharing first. Without a number it needs nobody (a direct link) or does not say; with zero it may never open. */
export function bySeeds(a: Pick<Source, "seeds">, b: Pick<Source, "seeds">): number {
    const rank = ({ seeds }: Pick<Source, "seeds">) => (seeds === null ? 0.5 : seeds);
    return rank(b) - rank(a);
}
