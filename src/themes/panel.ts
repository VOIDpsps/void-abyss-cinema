// SPDX-License-Identifier: GPL-3.0-only
// The color picker at the top of Settings > Themes.
import type { Lang } from "../discord-card/texts";
import { STORAGE_KEYS } from "../constants";
import { forkLang } from "../look/texts";
import { css, customTheme, HUES, isOwnTheme, modeOf, paletteOf, themeId, type Hue, type Mode, type OwnTheme } from "./palettes";

export const OWN_COLOR_KEY = "voidOwnColor"; // localStorage: the last color picked, "#rrggbb"

interface Texts extends Record<Hue, string> { dark: string; light: string; others: string; own: string; pick: string; hint: string; asDark: string; asLight: string }
const TEXTS: Record<Lang, Texts> = {
    "pt-BR": { own: "Sua cor", pick: "Escolher a cor", hint: "O app ajusta o claro e o escuro para o texto continuar legível.", asDark: "Escuro", asLight: "Claro", dark: "Cores escuras", light: "Cores claras", others: "Outros temas", void: "Void", pink: "Rosa", coral: "Coral", peach: "Pêssego", butter: "Manteiga", mint: "Menta", sky: "Céu", lavender: "Lavanda" },
    en: { own: "Your color", pick: "Pick a color", hint: "The app adjusts light and dark so that text stays readable.", asDark: "Dark", asLight: "Light", dark: "Dark colors", light: "Light colors", others: "Other themes", void: "Void", pink: "Pink", coral: "Coral", peach: "Peach", butter: "Butter", mint: "Mint", sky: "Sky", lavender: "Lavender" },
    es: { own: "Tu color", pick: "Elegir el color", hint: "La app ajusta el claro y el oscuro para que el texto siga siendo legible.", asDark: "Oscuro", asLight: "Claro", dark: "Colores oscuros", light: "Colores claros", others: "Otros temas", void: "Void", pink: "Rosa", coral: "Coral", peach: "Melocotón", butter: "Mantequilla", mint: "Menta", sky: "Cielo", lavender: "Lavanda" },
    fr: { own: "Votre couleur", pick: "Choisir la couleur", hint: "L'app ajuste le clair et le sombre pour que le texte reste lisible.", asDark: "Sombre", asLight: "Clair", dark: "Couleurs sombres", light: "Couleurs claires", others: "Autres thèmes", void: "Void", pink: "Rose", coral: "Corail", peach: "Pêche", butter: "Beurre", mint: "Menthe", sky: "Ciel", lavender: "Lavande" },
    de: { own: "Deine Farbe", pick: "Farbe wählen", hint: "Die App passt Hell und Dunkel an, damit Text lesbar bleibt.", asDark: "Dunkel", asLight: "Hell", dark: "Dunkle Farben", light: "Helle Farben", others: "Andere Themes", void: "Void", pink: "Rosa", coral: "Koralle", peach: "Pfirsich", butter: "Butter", mint: "Minze", sky: "Himmel", lavender: "Lavendel" },
    it: { own: "Il tuo colore", pick: "Scegli il colore", hint: "L'app regola chiaro e scuro perché il testo resti leggibile.", asDark: "Scuro", asLight: "Chiaro", dark: "Colori scuri", light: "Colori chiari", others: "Altri temi", void: "Void", pink: "Rosa", coral: "Corallo", peach: "Pesca", butter: "Burro", mint: "Menta", sky: "Cielo", lavender: "Lavanda" },
    ja: { own: "好きな色", pick: "色を選ぶ", hint: "文字が読みやすいように、明るさはアプリが調整します。", asDark: "ダーク", asLight: "ライト", dark: "ダークカラー", light: "ライトカラー", others: "その他のテーマ", void: "Void", pink: "ピンク", coral: "コーラル", peach: "ピーチ", butter: "バター", mint: "ミント", sky: "スカイ", lavender: "ラベンダー" },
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
.void-grid label{display:flex;flex-direction:column;gap:.5rem;cursor:pointer;overflow:visible;color:var(--foreground-color-primary,#fff);font-weight:600}
.void-grid input[type=color]{width:100%;height:4.75rem;padding:0;border:0;border-radius:.75rem;cursor:pointer;background:none;outline:1px solid color-mix(in srgb,var(--foreground-color-primary,#fff) 18%,transparent)}
.void-grid input[type=color]::-webkit-color-swatch-wrapper{padding:0}
.void-grid input[type=color]::-webkit-color-swatch{border:0;border-radius:.75rem}
.void-grid input[type=color]:hover{outline:2px solid color-mix(in srgb,var(--foreground-color-primary,#fff) 45%,transparent)}
.void-grid input[type=color]:focus-visible{outline:3px solid var(--accent-color,var(--primary-accent-color,#7b5bf5))}
#voidOwnColor-hint{margin:-.25rem .2rem 0;font-size:.85rem;color:var(--foreground-color-secondary,#bbb)}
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

/** A color of the person: the picker, and the dark and the light theme made from it. */
function ownColor(current: string, apply: (theme: string) => void): HTMLElement[] {
    const tx = TEXTS[forkLang()];
    const grid = document.createElement("div");
    grid.className = "void-grid";
    const input = document.createElement("input");
    input.type = "color";
    input.id = OWN_COLOR_KEY;
    const saved = localStorage.getItem(OWN_COLOR_KEY) ?? "";
    input.value = customTheme(saved, "dark") ? saved : "#7b5bf5";
    input.setAttribute("aria-describedby", `${OWN_COLOR_KEY}-hint`);
    const label = document.createElement("label");
    label.append(input, tx.pick);
    grid.append(label); // stays in place: taking it out would close the picker
    const draw = (now: string) => {
        grid.querySelectorAll("button").forEach((b) => b.remove());
        grid.append(...(["dark", "light"] as const).map((mode) =>
            swatchOf(customTheme(input.value, mode)!, mode === "dark" ? tx.asDark : tx.asLight, now, apply)));
    };
    // The theme in use may be another by now: it is read from what is saved
    const use = (): string => localStorage.getItem(STORAGE_KEYS.CURRENT_THEME) ?? "";
    let waiting = false;
    input.addEventListener("input", () => {
        localStorage.setItem(OWN_COLOR_KEY, input.value);
        if (waiting) return;
        waiting = true;
        // Dragging in the picker sends dozens of these a second
        setTimeout(() => {
            waiting = false;
            const now = use();
            const next = customTheme(input.value, isOwnTheme(now) ? modeOf(now) : "dark")!;
            apply(next);
            draw(next);
        }, 80);
    });
    draw(current);
    const hint = document.createElement("div");
    hint.id = `${OWN_COLOR_KEY}-hint`;
    hint.textContent = tx.hint;
    return [heading(tx.own), hint, grid];
}

/** `extra` goes between the colors and the list of other themes. */
export function createThemePanel(current: string, apply: (theme: string) => void, extra: HTMLElement): HTMLElement {
    const panel = document.createElement("div");
    panel.id = PANEL_ID;
    panel.append(...colorGrids(current, apply), ...ownColor(current, apply), extra, heading(TEXTS[forkLang()].others));
    return panel;
}

const swatch = (hue: Hue, mode: Mode, name: string, current: string, apply: (theme: string) => void) => swatchOf(themeId(hue, mode), name, current, apply);

function swatchOf(id: OwnTheme, name: string, current: string, apply: (theme: string) => void): HTMLElement {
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
