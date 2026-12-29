// SPDX-License-Identifier: GPL-3.0-only
// Stremio has its own "Show watching activity on Discord" in Settings > Integrations. It only asks
// Stremio's official app for a card, so here it would do nothing: this row takes its place and
// turns our card on and off. The other options of the card are below it, on the same page.
import { createToggle, type ToggleHandle } from "../components/ui-controls/uiControls";
import { CLASSES, STORAGE_KEYS } from "../constants";
import DiscordPresence from "../core/DiscordPresence";
import { onLanguage } from "../i18n/live";
import { forkLang } from "../look/texts";
import { discordTracker } from "../preload/ui/discordTracker";
import type { Lang } from "./texts";

const ROW_ID = "voidDiscordRow";
export const CARD_OPTIONS = "voidCardOptions";

export const ROW_TEXTS: Record<Lang, { label: string; description: string; more: string }> = {
    "pt-BR": { label: "Mostrar no Discord", description: "O que você está assistindo, com episódio, pausa e botões.", more: "Mais opções" },
    en: { label: "Show on Discord", description: "What you are watching, with episode, pause and buttons.", more: "More options" },
    es: { label: "Mostrar en Discord", description: "Lo que estás viendo, con episodio, pausa y botones.", more: "Más opciones" },
    fr: { label: "Afficher sur Discord", description: "Ce que vous regardez, avec épisode, pause et boutons.", more: "Plus d'options" },
    de: { label: "Auf Discord anzeigen", description: "Was du gerade ansiehst, mit Folge, Pause und Schaltflächen.", more: "Weitere Optionen" },
    it: { label: "Mostra su Discord", description: "Cosa stai guardando, con episodio, pausa e pulsanti.", more: "Altre opzioni" },
    ja: { label: "Discordに表示", description: "視聴中の作品を、エピソード、一時停止、ボタン付きで表示します。", more: "その他の設定" },
};

export const cardOn = (): boolean => localStorage.getItem(STORAGE_KEYS.DISCORD_RPC) === "true";
let toggle: ToggleHandle | null = null;

/** Turns the card on or off, wherever it was asked from. */
export function turnCard(on: boolean): void {
    localStorage.setItem(STORAGE_KEYS.DISCORD_RPC, on ? "true" : "false");
    if (on) {
        DiscordPresence.start();
        discordTracker.init();
    } else {
        discordTracker.stop();
        DiscordPresence.stop();
    }
    toggle?.setChecked(on);
    for (const id of ["discordrichpresence", "voidMenuDiscord"]) {
        const other = document.getElementById(id);
        other?.classList.toggle(CLASSES.CHECKED, on);
        other?.setAttribute("aria-checked", String(on));
    }
}

/** Copies the look of Stremio's Trakt row, which is always there. */
function build(sample: HTMLElement): HTMLElement | null {
    const tx = ROW_TEXTS[forkLang()];
    const row = sample.cloneNode(true) as HTMLElement;
    const label = row.querySelector<HTMLElement>('[class*="label-"]');
    const description = row.querySelector<HTMLElement>('[class*="description-"]');
    const control = row.querySelector<HTMLElement>(':scope > [class*="control-"]');
    const icon = row.querySelector("svg");
    if (!label || !control) return null;
    row.id = ROW_ID;
    row.dataset.row = "discord"; // Stremio's settings search looks for it
    row.lang = forkLang();
    row.tabIndex = -1;
    row.style.outline = "none";
    label.textContent = tx.label;
    if (description) description.textContent = tx.description;
    if (icon) {
        // A card with a picture and two lines
        icon.setAttribute("viewBox", "0 0 24 24");
        icon.innerHTML = '<path fill="currentColor" fill-rule="evenodd" d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm1.500 4v8h5V8h-5Zm7.500 1v2h6V9h-6Zm0 4v2h4v-2h-4Z"/>';
    }
    toggle = createToggle({ id: "voidDiscordToggle", title: tx.label, checked: cardOn(), onChange: turnCard });
    const more = document.createElement("button");
    more.type = "button";
    more.id = "voidDiscordMore";
    more.textContent = tx.more;
    more.addEventListener("click", () => document.getElementById(CARD_OPTIONS)?.scrollIntoView({ behavior: "smooth", block: "start" }));
    control.replaceChildren(more, toggle.el);
    control.style.cssText = "display:flex;align-items:center;gap:1.25rem";
    return row;
}

function place(): void {
    if (!location.hash.startsWith("#/settings")) return;
    const sample = document.querySelector<HTMLElement>('[data-row="trakt"]');
    const calendar = document.querySelector<HTMLElement>('[data-row="calendar"]');
    const mine = document.getElementById(ROW_ID);
    if (!sample || !calendar || (mine?.previousElementSibling === calendar && mine.lang === forkLang())) return;
    mine?.remove();
    const row = build(sample);
    if (row) calendar.after(row);
}

export function setupIntegrationsRow(): void {
    const style = document.createElement("style");
    style.textContent = `[data-row="discord"]:not(#${ROW_ID}) { display: none !important; }
#voidDiscordMore { padding: .55rem 1.1rem; border: 1.5px solid currentcolor; border-radius: 999px; background: none; color: var(--primary-accent-color); font: inherit; font-size: .95rem; font-weight: 600; white-space: nowrap; cursor: pointer; }
#voidDiscordMore:hover, #voidDiscordMore:focus-visible { background: var(--overlay-color); outline: none; }`;
    document.head.append(style);
    new MutationObserver((records) => { if (records.some((r) => r.addedNodes.length)) place(); })
        .observe(document.body, { childList: true, subtree: true });
    window.addEventListener("hashchange", place);
    onLanguage(place);
    place();
}
