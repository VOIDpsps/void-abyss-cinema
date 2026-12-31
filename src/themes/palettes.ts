// SPDX-License-Identifier: GPL-3.0-only
// The app's own color themes: every hue in a dark and a light version, from one recipe, so that they
// stay equally soft and equally readable (tests/unit/themes.test.js measures the contrast).
// Colors are in OKLCH: [lightness 0-1, chroma, hue].

export const HUES = ["void", "pink", "coral", "peach", "butter", "mint", "sky", "lavender"] as const;
export type Hue = (typeof HUES)[number];
export type Mode = "dark" | "light";
/** A color of the person: `void:own-<hue 0-359>-<strength 0-100>-<mode>`. */
export type CustomTheme = `void:own-${number}-${number}-${Mode}`;
export type OwnTheme = `void:${Hue}-${Mode}` | CustomTheme;
export type Lch = [number, number, number];

interface Tone {
    hue: number;
    /** How much of the hue goes into backgrounds; "void" is almost neutral. */
    tint: number;
    /** Strength of the accent in the light version, where the hues do not all reach the same. */
    vivid: number;
    /** Instead of a color: off-white for the main button, ash for what is on, steel for the labels. Each one apart. */
    grey?: true;
}
const TONES: Record<Hue, Tone> = {
    void: { hue: 72, tint: 0.12, vivid: 0, grey: true },
    pink: { hue: 355, tint: 1, vivid: 0.14 },
    coral: { hue: 25, tint: 1, vivid: 0.135 },
    peach: { hue: 55, tint: 0.9, vivid: 0.115 },
    butter: { hue: 92, tint: 0.85, vivid: 0.1 },
    mint: { hue: 162, tint: 0.85, vivid: 0.1 },
    sky: { hue: 240, tint: 1, vivid: 0.11 },
    lavender: { hue: 300, tint: 1, vivid: 0.14 },
};

export interface Palette {
    from: Lch;
    to: Lch;
    modal: Lch;
    text: Lch;
    textSoft: Lch;
    accent: Lch;
    onAccent: Lch;
    action: Lch;
    onAction: Lch;
    /** Painted over the background with `surfaceAlpha`. */
    surface: Lch;
    surfaceAlpha: number;
    notice: Lch;
    onNotice: Lch;
    success: Lch;
    warning: Lch;
    danger: Lch;
}

export const themeId = (hue: Hue, mode: Mode): OwnTheme => `void:${hue}-${mode}`;
export const OWN_THEMES: OwnTheme[] = HUES.flatMap((h) => [themeId(h, "dark"), themeId(h, "light")]);
const CUSTOM = /^void:own-(\d{1,3})-(\d{1,3})-(?:dark|light)$/;
function customOf(id: unknown): { hue: number; strength: number } | null {
    const m = typeof id === "string" ? CUSTOM.exec(id) : null;
    if (!m || Number(m[1]) > 359 || Number(m[2]) > 100) return null;
    return { hue: Number(m[1]), strength: Number(m[2]) / 100 };
}
export const isCustomTheme = (id: unknown): id is CustomTheme => customOf(id) !== null;
export const isOwnTheme = (id: unknown): id is OwnTheme => (OWN_THEMES as unknown[]).includes(id) || isCustomTheme(id);
export const modeOf = (id: OwnTheme): Mode => (id.endsWith("-light") ? "light" : "dark");

export function paletteOf(id: OwnTheme): Palette {
    const custom = customOf(id);
    if (!custom) return recipe(TONES[id.slice("void:".length).split("-")[0] as Hue], modeOf(id));
    const { hue, strength } = custom;
    const p = recipe({ hue, tint: strength, vivid: 0.14 * strength }, modeOf(id));
    // A grey stays grey, and no hue asks for more than the screen can show
    for (const key of ["text", "textSoft", "onAccent", "onAction"] as const) p[key][1] *= strength;
    if (modeOf(id) === "dark") for (const key of ["accent", "action"] as const) p[key][1] *= strength;
    for (const value of Object.values(p) as (Lch | number)[]) if (typeof value !== "number") value[1] = fit(value);
    return p;
}

function recipe(tone: Tone, mode: Mode): Palette {
    const p = colors(tone, mode), grey = (lightness: number): Lch => [lightness, 0.008, tone.hue];
    if (!tone.grey) return p;
    return mode === "dark"
        ? { ...p, action: grey(0.94), onAction: grey(0.2), accent: grey(0.78), onAccent: grey(0.2), notice: grey(0.61), onNotice: grey(0.16) }
        : { ...p, action: grey(0.24), onAction: grey(0.98), accent: grey(0.42), onAccent: grey(0.98), notice: grey(0.7), onNotice: grey(0.2) };
}

function colors({ hue, tint, vivid }: Tone, mode: Mode): Palette {
    return mode === "dark"
        ? {
            from: [0.165, 0.014 * tint, hue],
            to: [0.26, 0.042 * tint, hue],
            modal: [0.225, 0.03 * tint, hue],
            text: [0.96, 0.01, hue],
            textSoft: [0.81, 0.022, hue],
            accent: [0.82, 0.09, hue],
            onAccent: [0.22, 0.04, hue],
            action: [0.82, 0.09, hue],
            onAction: [0.22, 0.04, hue],
            surface: [0.9, 0.04 * tint, hue],
            surfaceAlpha: 0.08,
            notice: [0.87, 0.1, 92],
            onNotice: [0.22, 0.04, 92],
            success: [0.83, 0.1, 158],
            warning: [0.5, 0.1, 60], // Stremio writes on it with `text`
            danger: [0.72, 0.13, 22],
        }
        : {
            from: [0.9, 0.045 * tint, hue],
            to: [0.96, 0.017 * tint, hue],
            modal: [0.98, 0.01 * tint, hue],
            text: [0.27, 0.035, hue],
            textSoft: [0.42, 0.04, hue],
            accent: [0.52, vivid, hue],
            onAccent: [0.98, 0.008, hue],
            action: [0.52, vivid, hue],
            onAction: [0.98, 0.008, hue],
            surface: [0.45, 0.09 * tint, hue],
            surfaceAlpha: 0.09,
            notice: [0.8, 0.12, 88],
            onNotice: [0.22, 0.04, 92],
            success: [0.5, 0.1, 158],
            warning: [0.82, 0.1, 70],
            danger: [0.52, 0.16, 25],
        };
}

/** OKLCH to linear sRGB, with Björn Ottosson's matrices. */
function linear([L, C, H]: Lch): number[] {
    const a = C * Math.cos((H * Math.PI) / 180), b = C * Math.sin((H * Math.PI) / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

/** The most chroma this color can have, up to its own, and still be a color of the screen. */
function fit([l, c, h]: Lch): number {
    while (c > 0 && linear([l, c, h]).some((x) => x < 0 || x > 1)) c -= 0.002;
    return Math.max(0, c);
}

/** "#rrggbb" to the hue and strength of a theme of the person. Its lightness is left to the recipe. */
export function customTheme(hex: string, mode: Mode): CustomTheme | null {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return null;
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    const hue = (Math.round((Math.atan2(B, A) * 180) / Math.PI) + 360) % 360;
    return `void:own-${hue}-${Math.round(Math.min(1, Math.hypot(A, B) / 0.12) * 100)}-${mode}`;
}

export const css = ([l, c, h]: Lch, alpha = 1): string =>
    `oklch(${l} ${Number(c.toFixed(4))} ${h}${alpha === 1 ? "" : ` / ${alpha}`})`;

/** The stylesheet of a theme: only the color variables that Stremio Web and this app read. */
export function themeCss(id: OwnTheme): string {
    const p = paletteOf(id);
    const dark = modeOf(id) === "dark";
    const vars: Record<string, string> = {
        "background-color-primary": css(p.from),
        "background-color-secondary": css(p.to),
        "foreground-color-primary": css(p.text),
        "foreground-color-secondary": css(p.textSoft),
        "surface-background-color": css(p.surface, p.surfaceAlpha),
        "overlay-background-color": css(dark ? p.from : p.modal, dark ? 0.72 : 0.82),
        "modal-background-color": css(p.modal),
        "modal-backdrop-color": css([dark ? 0.1 : 0.35, 0.02, p.from[2]], dark ? 0.6 : 0.4),
        "drop-shadow-color": css([dark ? 0.08 : 0.45, 0.03, p.from[2]], dark ? 0.6 : 0.28),
        "accent-background-color": css(p.accent),
        "accent-foreground-color": css(p.onAccent),
        "action-background-color": css(p.action),
        "action-foreground-color": css(p.onAction),
        "notice-color": css(p.notice),
        "notice-foreground-color": css(p.onNotice),
        "filters-color": css(p.accent),
        "success-color": css(p.success),
        "warning-color": css(p.warning),
        "danger-color": css(p.danger),
        // Older names, still read by plugins and by the Enhanced settings pages
        "accent-color": css(p.accent),
        "void-switch": css(p.accent),
        "action-color": css(p.action),
        "primary-accent-color": css(p.accent),
        "primary-background-color": css(p.from),
        "secondary-background-color": css(p.to),
        "primary-foreground-color": css(p.text),
        "overlay-color": css(p.surface, p.surfaceAlpha),
    };
    const lines = Object.entries(vars).map(([k, v]) => `--${k}:${v};`).join("");
    // The Enhanced pages write in white, or in the text color, over the accent: too close to a pastel
    const onAccent = ".enhanced-option-content .button:hover,.enhanced-button:hover,.enhanced-link:hover *,.enhanced-icon-button.active,.enhanced-modal-btn.variant-primary";
    const extras = `:is(${onAccent}){color:${css(p.onAccent)}!important}`
        + `.enhanced-toggle.checked .enhanced-toggle-thumb{background-color:${css(p.onAccent)}!important}.enhanced-action-btn.is-install,.enhanced-action-btn.is-install *{color:${css(p.onAction)}!important}`;
    // Settings show Stremio's switches next to ours: one color for all. And its "Add URL" writes in the text color over the button's
    const switches = `[class*="settings-content-"] [class*="toggle-container-"].checked{--action-background-color:${css(p.accent)};--action-foreground-color:${css(p.onAccent)}}`
        + `[class*="add-url-"]:not(:hover),[class*="add-url-"]:not(:hover) *{color:${css(p.onAction)}!important}`;
    const page = dark ? "" : `html:root{--void-ink:48,38,42;--void-popup:${css(p.modal)}}`
        + `.enhanced-ui-select{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2330262a' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")!important}`
        + `.enhanced-markdown pre{background:rgba(48,38,42,.08)!important}`;
    // The controls of the player are over the video, dark in every theme
    const over = paletteOf(`${id.slice(0, id.lastIndexOf("-"))}-dark` as OwnTheme);
    const player = dark ? "" : `[class*="control-bar-container"]{--accent-background-color:${css(over.accent)};--accent-foreground-color:${css(over.onAccent)}}`;
    // Over a picture, the play button at rest and the progress bar are white on black in every theme:
    // Stremio paints them with the theme's text colors, which are dark in some of them
    const onPicture = `[class*="meta-item-container"]:not(.hovered,.active,.selected,:focus-within) [class*="play-icon-layer"]{--action-foreground-color:#fff;--background-color-primary:#000}`
        + `[class*="poster-container"] [class*="progress-bar-layer"]{--foreground-color-primary:#fff;background:rgba(0,0,0,.35)}`;
    // "html:root" wins over the ":root" rule that Stremio adds later for its own theme
    return `html:root{color-scheme:${dark ? "dark" : "light"};${lines}--stremio-symbol:initial!important;}${extras}${switches}${onPicture}${page}${player}`;
}
