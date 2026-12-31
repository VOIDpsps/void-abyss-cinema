// SPDX-License-Identifier: GPL-3.0-only
import type { Lang } from "../discord-card/texts";
import { forkLang } from "../look/texts";

interface SourceTexts {
    /** Number of sources in a group: one, and more. */
    one: string; many: string;
    /** Of people, next to the number. */
    people: string; most: string; nobody: string; sharing: string;
    sd: string; cam: string; other: string;
    sdr: string; from: string; size: string; audio: string; multi: string; dual: string;
}

const TEXTS: Record<Lang, SourceTexts> = {
    "pt-BR": { one: "1 fonte", many: "{n} fontes", people: "pessoas", most: "até {n} pessoas", nobody: "Ninguém compartilha agora: pode não abrir", sharing: "{n} pessoas compartilham (seeds)", sd: "480p ou menos", cam: "Gravada no cinema", other: "Outras", sdr: "A fonte não fala em HDR", from: "De onde vem", size: "Tamanho", audio: "Áudio", multi: "Vários idiomas", dual: "Dois idiomas" },
    en: { one: "1 source", many: "{n} sources", people: "people", most: "up to {n} people", nobody: "Nobody is sharing it now: it may not open", sharing: "{n} people sharing (seeds)", sd: "480p or less", cam: "Recorded in a cinema", other: "Others", sdr: "The source does not mention HDR", from: "Where it comes from", size: "Size", audio: "Audio", multi: "Several languages", dual: "Two languages" },
    es: { one: "1 fuente", many: "{n} fuentes", people: "personas", most: "hasta {n} personas", nobody: "Nadie la comparte ahora: puede que no se abra", sharing: "{n} personas la comparten (seeds)", sd: "480p o menos", cam: "Grabada en el cine", other: "Otras", sdr: "La fuente no menciona HDR", from: "De dónde viene", size: "Tamaño", audio: "Audio", multi: "Varios idiomas", dual: "Dos idiomas" },
    fr: { one: "1 source", many: "{n} sources", people: "personnes", most: "jusqu'à {n} personnes", nobody: "Personne ne la partage : elle peut ne pas s'ouvrir", sharing: "{n} personnes la partagent (seeds)", sd: "480p ou moins", cam: "Filmée au cinéma", other: "Autres", sdr: "La source ne mentionne pas le HDR", from: "Provenance", size: "Taille", audio: "Audio", multi: "Plusieurs langues", dual: "Deux langues" },
    de: { one: "1 Quelle", many: "{n} Quellen", people: "Personen", most: "bis zu {n} Personen", nobody: "Niemand teilt sie gerade: öffnet sich vielleicht nicht", sharing: "{n} Personen teilen sie (Seeds)", sd: "480p oder weniger", cam: "Im Kino abgefilmt", other: "Andere", sdr: "Die Quelle erwähnt kein HDR", from: "Herkunft", size: "Größe", audio: "Ton", multi: "Mehrere Sprachen", dual: "Zwei Sprachen" },
    it: { one: "1 fonte", many: "{n} fonti", people: "persone", most: "fino a {n} persone", nobody: "Nessuno la condivide ora: potrebbe non aprirsi", sharing: "{n} persone la condividono (seed)", sd: "480p o meno", cam: "Ripresa al cinema", other: "Altre", sdr: "La fonte non parla di HDR", from: "Provenienza", size: "Dimensione", audio: "Audio", multi: "Più lingue", dual: "Due lingue" },
    ja: { one: "ソース1件", many: "ソース{n}件", people: "人", most: "最大{n}人", nobody: "今は誰も共有していません。開けない可能性があります", sharing: "{n}人が共有中（シード）", sd: "480p以下", cam: "映画館での録画", other: "その他", sdr: "HDRの記載はありません", from: "提供元", size: "サイズ", audio: "音声", multi: "複数の言語", dual: "2か国語" },
};
export const sourceTexts = (): SourceTexts => TEXTS[forkLang()];
export const ALL_SOURCE_TEXTS = TEXTS;

/** "pt-BR" in the language of the interface: "português (Brasil)". */
export function languageName(code: string): string {
    const lang = forkLang();
    const name = new Intl.DisplayNames([lang], { type: "language" }).of(code) ?? code;
    return name.charAt(0).toLocaleUpperCase(lang) + name.slice(1);
}
