// SPDX-License-Identifier: GPL-3.0-only
import type { Lang } from "../discord-card/texts";

export interface PlayerMenuTexts { font: string; bold: string; standard: string; auto: string }
export const PLAYER_MENU_TEXTS: Record<Lang, PlayerMenuTexts> = {
    "pt-BR": { font: "Fonte", bold: "Negrito", standard: "Padrão", auto: "Automática" },
    en: { font: "Font", bold: "Bold", standard: "Default", auto: "Automatic" },
    es: { font: "Fuente", bold: "Negrita", standard: "Predeterminada", auto: "Automática" },
    fr: { font: "Police", bold: "Gras", standard: "Par défaut", auto: "Automatique" },
    de: { font: "Schrift", bold: "Fett", standard: "Standard", auto: "Automatisch" },
    it: { font: "Carattere", bold: "Grassetto", standard: "Predefinito", auto: "Automatiche" },
    ja: { font: "フォント", bold: "太字", standard: "標準", auto: "自動" },
};
