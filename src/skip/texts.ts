// SPDX-License-Identifier: GPL-3.0-only
import type { Lang } from "../discord-card/texts";
import type { MarkType } from "./marks";

export interface SkipTexts {
    intro: string;
    recap: string;
    credits: string;
    introSkipped: string;
    recapSkipped: string;
    bothSkipped: string;
    back: string;
    /** On the bar of the player. */
    marks: Record<MarkType, string>;
    title: string;
    mode: string;
    modeDesc: string;
    auto: string;
    button: string;
    off: string;
}

export const SKIP_TEXTS: Record<Lang, SkipTexts> = {
    "pt-BR": {
        intro: "Pular abertura",
        recap: "Pular recapitulação",
        credits: "Pular créditos",
        introSkipped: "Abertura pulada",
        recapSkipped: "Recapitulação pulada",
        bothSkipped: "Recapitulação e abertura puladas",
        back: "Voltar",
        marks: { intro: "Abertura", recap: "Recapitulação", credits: "Créditos", scene: "Cena extra" },
        title: "Pular abertura e recapitulação",
        mode: "Abertura e recapitulação",
        modeDesc: "Usa horários enviados pela comunidade (TheIntroDB para séries, AniSkip para anime), que recebem o ID do título e o número do episódio. Nem todo episódio tem. Os créditos têm só o botão.",
        auto: "Pular automaticamente",
        button: "Mostrar um botão",
        off: "Desligado",
    },
    en: {
        intro: "Skip intro",
        recap: "Skip recap",
        credits: "Skip credits",
        introSkipped: "Intro skipped",
        recapSkipped: "Recap skipped",
        bothSkipped: "Recap and intro skipped",
        back: "Go back",
        marks: { intro: "Opening", recap: "Recap", credits: "Credits", scene: "Extra scene" },
        title: "Skip intros and recaps",
        mode: "Intros and recaps",
        modeDesc: "Uses times submitted by the community (TheIntroDB for series, AniSkip for anime), which receive the title ID and the episode number. Not every episode has them. Credits only get the button.",
        auto: "Skip automatically",
        button: "Show a button",
        off: "Off",
    },
    es: {
        intro: "Saltar intro",
        recap: "Saltar resumen",
        credits: "Saltar créditos",
        introSkipped: "Intro saltada",
        recapSkipped: "Resumen saltado",
        bothSkipped: "Resumen e intro saltados",
        back: "Volver",
        marks: { intro: "Apertura", recap: "Resumen", credits: "Créditos", scene: "Escena extra" },
        title: "Saltar intros y resúmenes",
        mode: "Intros y resúmenes",
        modeDesc: "Usa tiempos enviados por la comunidad (TheIntroDB para series, AniSkip para anime), que reciben el ID del título y el número del episodio. No todos los episodios los tienen. Los créditos solo tienen el botón.",
        auto: "Saltar automáticamente",
        button: "Mostrar un botón",
        off: "Desactivado",
    },
    fr: {
        intro: "Passer l'intro",
        recap: "Passer le récap",
        credits: "Passer le générique",
        introSkipped: "Intro passée",
        recapSkipped: "Récap passé",
        bothSkipped: "Récap et intro passés",
        back: "Revenir",
        marks: { intro: "Générique de début", recap: "Récapitulatif", credits: "Générique de fin", scene: "Scène bonus" },
        title: "Passer les intros et les récaps",
        mode: "Intros et récaps",
        modeDesc: "Utilise des repères envoyés par la communauté (TheIntroDB pour les séries, AniSkip pour les animés), qui reçoivent l'ID du titre et le numéro de l'épisode. Tous les épisodes n'en ont pas. Le générique n'a que le bouton.",
        auto: "Passer automatiquement",
        button: "Afficher un bouton",
        off: "Désactivé",
    },
    de: {
        intro: "Intro überspringen",
        recap: "Rückblick überspringen",
        credits: "Abspann überspringen",
        introSkipped: "Intro übersprungen",
        recapSkipped: "Rückblick übersprungen",
        bothSkipped: "Rückblick und Intro übersprungen",
        back: "Zurück",
        marks: { intro: "Vorspann", recap: "Rückblick", credits: "Abspann", scene: "Extraszene" },
        title: "Intros und Rückblicke überspringen",
        mode: "Intros und Rückblicke",
        modeDesc: "Nutzt Zeiten aus der Community (TheIntroDB für Serien, AniSkip für Anime); diese Dienste erhalten die Titel-ID und die Folgennummer. Nicht jede Folge hat welche. Für den Abspann gibt es nur die Schaltfläche.",
        auto: "Automatisch überspringen",
        button: "Schaltfläche anzeigen",
        off: "Aus",
    },
    it: {
        intro: "Salta intro",
        recap: "Salta riassunto",
        credits: "Salta titoli di coda",
        introSkipped: "Intro saltata",
        recapSkipped: "Riassunto saltato",
        bothSkipped: "Riassunto e intro saltati",
        back: "Torna indietro",
        marks: { intro: "Sigla", recap: "Riassunto", credits: "Titoli di coda", scene: "Scena extra" },
        title: "Salta intro e riassunti",
        mode: "Intro e riassunti",
        modeDesc: "Usa i tempi inviati dalla comunità (TheIntroDB per le serie, AniSkip per gli anime), che ricevono l'ID del titolo e il numero dell'episodio. Non tutti gli episodi li hanno. I titoli di coda hanno solo il pulsante.",
        auto: "Salta automaticamente",
        button: "Mostra un pulsante",
        off: "Disattivato",
    },
    ja: {
        intro: "オープニングをスキップ",
        recap: "あらすじをスキップ",
        credits: "エンディングをスキップ",
        introSkipped: "オープニングをスキップしました",
        recapSkipped: "あらすじをスキップしました",
        bothSkipped: "あらすじとオープニングをスキップしました",
        back: "戻る",
        marks: { intro: "オープニング", recap: "あらすじ", credits: "エンドロール", scene: "追加シーン" },
        title: "オープニングとあらすじのスキップ",
        mode: "オープニングとあらすじ",
        modeDesc: "コミュニティが投稿した時間情報を使用します（シリーズはTheIntroDB、アニメはAniSkip）。作品IDとエピソード番号がこれらのサービスに送信されます。すべてのエピソードにあるわけではありません。エンディングはボタンのみです。",
        auto: "自動でスキップ",
        button: "ボタンを表示",
        off: "オフ",
    },
};
