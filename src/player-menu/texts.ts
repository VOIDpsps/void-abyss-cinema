// SPDX-License-Identifier: GPL-3.0-only
import type { Lang } from "../discord-card/texts";

export interface PlayerMenuTexts { font: string; bold: string; standard: string; auto: string; ends: string; clock: string; clockDesc: string; clockSystem: string }
export const PLAYER_MENU_TEXTS: Record<Lang, PlayerMenuTexts> = {
    "pt-BR": { font: "Fonte", bold: "Negrito", standard: "Padrão", auto: "Automática", ends: "Termina às {t}", clock: "Relógio do player", clockDesc: "Como mostrar a hora em que o vídeo termina.", clockSystem: "Como no Windows" },
    en: { font: "Font", bold: "Bold", standard: "Default", auto: "Automatic", ends: "Ends at {t}", clock: "Clock of the player", clockDesc: "How to write the time the video ends.", clockSystem: "As in Windows" },
    es: { font: "Fuente", bold: "Negrita", standard: "Predeterminada", auto: "Automática", ends: "Termina a las {t}", clock: "Reloj del reproductor", clockDesc: "Cómo mostrar la hora a la que termina el vídeo.", clockSystem: "Como en Windows" },
    fr: { font: "Police", bold: "Gras", standard: "Par défaut", auto: "Automatique", ends: "Fin à {t}", clock: "Horloge du lecteur", clockDesc: "Comment afficher l'heure de fin de la vidéo.", clockSystem: "Comme dans Windows" },
    de: { font: "Schrift", bold: "Fett", standard: "Standard", auto: "Automatisch", ends: "Endet um {t}", clock: "Uhr des Players", clockDesc: "So wird angezeigt, wann das Video endet.", clockSystem: "Wie in Windows" },
    it: { font: "Carattere", bold: "Grassetto", standard: "Predefinito", auto: "Automatiche", ends: "Finisce alle {t}", clock: "Orologio del lettore", clockDesc: "Come mostrare l'ora in cui finisce il video.", clockSystem: "Come in Windows" },
    ja: { font: "フォント", bold: "太字", standard: "標準", auto: "自動", ends: "{t}に終了", clock: "プレーヤーの時計", clockDesc: "動画が終わる時刻の表示方法です。", clockSystem: "Windowsと同じ" },
};
