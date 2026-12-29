// SPDX-License-Identifier: GPL-3.0-only
// The color picker at the top of Settings > Themes.
import { ipcRenderer } from "electron";
import DiscordPresence from "../core/DiscordPresence";
import { CARD_IPC } from "../discord-card/channels";
import { resolveLang, type Lang } from "../discord-card/texts";
import { css, HUES, paletteOf, themeId, type Hue, type Mode } from "./palettes";

interface Texts extends Record<Hue, string> { dark: string; light: string; others: string }
const TEXTS: Record<Lang, Texts> = {
    "pt-BR": { dark: "Cores escuras", light: "Cores claras", others: "Outros temas", void: "Void", pink: "Rosa", coral: "Coral", peach: "Pêssego", butter: "Manteiga", mint: "Menta", sky: "Céu", lavender: "Lavanda" },
    en: { dark: "Dark colors", light: "Light colors", others: "Other themes", void: "Void", pink: "Pink", coral: "Coral", peach: "Peach", butter: "Butter", mint: "Mint", sky: "Sky", lavender: "Lavender" },
    es: { dark: "Colores oscuros", light: "Colores claros", others: "Otros temas", void: "Void", pink: "Rosa", coral: "Coral", peach: "Melocotón", butter: "Mantequilla", mint: "Menta", sky: "Cielo", lavender: "Lavanda" },
    fr: { dark: "Couleurs sombres", light: "Couleurs claires", others: "Autres thèmes", void: "Void", pink: "Rose", coral: "Corail", peach: "Pêche", butter: "Beurre", mint: "Menthe", sky: "Ciel", lavender: "Lavande" },
    de: { dark: "Dunkle Farben", light: "Helle Farben", others: "Andere Themes", void: "Void", pink: "Rosa", coral: "Koralle", peach: "Pfirsich", butter: "Butter", mint: "Minze", sky: "Himmel", lavender: "Lavendel" },
    it: { dark: "Colori scuri", light: "Colori chiari", others: "Altri temi", void: "Void", pink: "Rosa", coral: "Corallo", peach: "Pesca", butter: "Burro", mint: "Menta", sky: "Cielo", lavender: "Lavanda" },
    ja: { dark: "ダークカラー", light: "ライトカラー", others: "その他のテーマ", void: "Void", pink: "ピンク", coral: "コーラル", peach: "ピーチ", butter: "バター", mint: "ミント", sky: "スカイ", lavender: "ラベンダー" },
};

const PANEL_ID = "voidThemes";
const STYLE = `
#${PANEL_ID}{display:flex;flex-direction:column;gap:.75rem;margin-bottom:.75rem;overflow:visible}
#${PANEL_ID} .void-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(9rem,1fr));gap:.75rem;overflow:visible;padding:3px}
#${PANEL_ID} button{display:flex;flex-direction:column;gap:.5rem;padding:0;cursor:pointer;text-align:left;overflow:visible;color:var(--foreground-color-primary,#fff);font-weight:600}
#${PANEL_ID} .void-swatch{position:relative;height:4.75rem;border-radius:.75rem;outline:1px solid color-mix(in srgb,var(--foreground-color-primary,#fff) 18%,transparent)}
#${PANEL_ID} button:hover .void-swatch{outline:2px solid color-mix(in srgb,var(--foreground-color-primary,#fff) 45%,transparent)}
#${PANEL_ID} button[aria-pressed=true] .void-swatch,#${PANEL_ID} button:focus-visible .void-swatch{outline:3px solid var(--accent-color,var(--primary-accent-color,#7b5bf5))}
#${PANEL_ID} .void-swatch i{position:absolute;border-radius:.3rem}
`;

/** Marks the theme in use. Does nothing while the panel is not on screen. */
export function refreshThemePanel(current: string): void {
    document.querySelectorAll<HTMLElement>(`#${PANEL_ID} button`).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.void === current)));
}

export function createThemePanel(current: string, apply: (theme: string) => void): HTMLElement {
    const panel = document.createElement("div");
    panel.id = PANEL_ID;
    void (async () => {
        // The language of the other options of this fork
        const chosen = DiscordPresence.settings().language;
        const system = await ipcRenderer.invoke(CARD_IPC.LANGUAGE).catch(() => navigator.language) as string;
        fill(panel, TEXTS[chosen === "auto" ? resolveLang(system) : chosen], current, apply);
    })();
    return panel;
}

function fill(panel: HTMLElement, tx: Texts, current: string, apply: (theme: string) => void): void {
    const style = document.createElement("style");
    style.textContent = STYLE;
    panel.append(style);

    const heading = (text: string) => {
        const h = document.createElement("div");
        h.className = "enhanced-subsection-title";
        h.textContent = text;
        return h;
    };
    const swatch = (hue: Hue, mode: Mode) => {
        const id = themeId(hue, mode);
        const p = paletteOf(id);
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.void = id;
        button.setAttribute("aria-pressed", String(id === current));
        const box = document.createElement("span");
        box.className = "void-swatch";
        box.style.background = `linear-gradient(41deg, ${css(p.from)}, ${css(p.to)})`;
        const part = (color: string, left: string, width: string, bottom: string, height: string) => {
            const i = document.createElement("i");
            Object.assign(i.style, { background: color, left, width, bottom, height });
            box.append(i);
        };
        part(css(p.text), "10%", "38%", "62%", "10%");
        part(css(p.accent), "10%", "24%", "16%", "28%");
        part(css(p.action), "38%", "24%", "16%", "28%");
        part(css(p.surface, p.surfaceAlpha * 2), "66%", "24%", "16%", "28%");
        const label = document.createElement("span");
        label.textContent = tx[hue];
        button.append(box, label);
        button.addEventListener("click", () => apply(id));
        return button;
    };
    for (const mode of ["dark", "light"] as const) {
        const grid = document.createElement("div");
        grid.className = "void-grid";
        grid.append(...HUES.map((h) => swatch(h, mode)));
        panel.append(heading(tx[mode]), grid);
    }
    panel.append(heading(tx.others));
}
