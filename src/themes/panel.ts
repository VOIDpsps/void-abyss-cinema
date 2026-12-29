// SPDX-License-Identifier: GPL-3.0-only
// The color picker at the top of Settings > Themes.
import type { Lang } from "../discord-card/texts";
import { forkLang } from "../look/texts";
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
const STYLE_ID = "voidThemesStyle";
const STYLE = `
#${PANEL_ID}{display:flex;flex-direction:column;gap:.75rem;margin-bottom:.75rem;overflow:visible}
.void-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(9rem,1fr));gap:.75rem;overflow:visible;padding:3px}
.void-grid button{display:flex;flex-direction:column;gap:.5rem;padding:0;cursor:pointer;text-align:left;overflow:visible;color:var(--foreground-color-primary,#fff);font-weight:600}
.void-swatch{position:relative;height:4.75rem;border-radius:.75rem;outline:1px solid color-mix(in srgb,var(--foreground-color-primary,#fff) 18%,transparent)}
.void-grid button:hover .void-swatch{outline:2px solid color-mix(in srgb,var(--foreground-color-primary,#fff) 45%,transparent)}
.void-grid button[aria-pressed=true] .void-swatch,.void-grid button:focus-visible .void-swatch{outline:3px solid var(--accent-color,var(--primary-accent-color,#7b5bf5))}
.void-swatch i{position:absolute;border-radius:.3rem}
`;

/** Marks the theme in use. Does nothing while the panel is not on screen. */
export function refreshThemePanel(current: string): void {
    document.querySelectorAll<HTMLElement>(".void-grid button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.void === current)));
}

const heading = (text: string) => {
    const h = document.createElement("div");
    h.className = "enhanced-subsection-title";
    h.textContent = text;
    return h;
};

/** The two grids of colors, each with its title. */
export function colorGrids(current: string, apply: (theme: string) => void): HTMLElement[] {
    if (!document.getElementById(STYLE_ID)) {
        const style = document.createElement("style");
        style.id = STYLE_ID;
        style.textContent = STYLE;
        document.head.append(style);
    }
    const tx = TEXTS[forkLang()];
    return (["dark", "light"] as const).flatMap((mode) => {
        const grid = document.createElement("div");
        grid.className = "void-grid";
        grid.append(...HUES.map((h) => swatch(h, mode, tx[h], current, apply)));
        return [heading(tx[mode]), grid];
    });
}

/** `extra` goes between the colors and the list of other themes. */
export function createThemePanel(current: string, apply: (theme: string) => void, extra: HTMLElement): HTMLElement {
    const panel = document.createElement("div");
    panel.id = PANEL_ID;
    panel.append(...colorGrids(current, apply), extra, heading(TEXTS[forkLang()].others));
    return panel;
}

function swatch(hue: Hue, mode: Mode, name: string, current: string, apply: (theme: string) => void): HTMLElement {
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
    label.textContent = name;
    button.append(box, label);
    button.addEventListener("click", () => apply(id));
    return button;
}
