// SPDX-License-Identifier: GPL-3.0-only
// Settings > Integrations: the Discord card and TMDB. Settings > Player: skipping.
import { createOptionRow, createSelectOption, createSubsectionTitle, createTextInput, createToggleOption } from "../components/ui-controls/uiControls";
import DiscordPresence from "../core/DiscordPresence";
import { createDetailsSettings } from "../details/settingsPanel";
import { localized } from "../i18n/live";
import { forkLang } from "../look/texts";
import { CARD_OPTIONS, cardOn, turnCard } from "./integrationsRow";
import type { CardSettings } from "./settings";
import { SKIP_KEY, skipMode } from "../skip/player";
import { SKIP_TEXTS } from "../skip/texts";
import { LANG_NAMES, LANGS, UI_TEXTS } from "./texts";

export function appendCardSettings(category: HTMLElement): void {
    // Only seen if the row in Stremio's list could not be placed (integrationsRow.ts)
    const { row } = createToggleOption({ id: "discordrichpresence", label: "Discord Rich Presence", description: "Show what you are watching on your Discord profile.", checked: cardOn(), onChange: turnCard });
    row.classList.add("void-discord-main");
    category.append(row, localized(createCardSettings), localized(createDetailsSettings));
}

export function createSkipSettings(): HTMLElement {
    const skip = SKIP_TEXTS[forkLang()];
    const panel = document.createElement("div");
    panel.append(
        createSubsectionTitle(skip.title),
        createSelectOption({
            id: "skipSegments",
            label: skip.mode,
            description: skip.modeDesc,
            options: [{ value: "button", label: skip.button }, { value: "auto", label: skip.auto }, { value: "off", label: skip.off }],
            value: skipMode(),
            onChange: (v) => localStorage.setItem(SKIP_KEY, v),
        }).row,
    );
    return panel;
}

function createCardSettings(): HTMLElement {
    const panel = document.createElement("div");
    panel.id = CARD_OPTIONS;
    const cfg = DiscordPresence.settings();
    const lang = forkLang();
    const tx = UI_TEXTS[lang];
    const save = (change: Partial<CardSettings>) => DiscordPresence.saveSettings(change);

    const toggle = (id: string, label: string, checked: boolean, apply: (on: boolean) => void, description?: string) =>
        createToggleOption({ id: `discordCard-${id}`, label, description, checked, onChange: apply }).row;
    const hide = (id: string, label: string, types: string[]) =>
        toggle(id, label, types.every((t) => cfg.hideTypes.includes(t)), (on) => {
            const others = DiscordPresence.settings().hideTypes.filter((t) => !types.includes(t));
            save({ hideTypes: on ? [...others, ...types] : others });
        });

    const blocklist = createTextInput({ id: "discordCard-blocklist", value: cfg.blocklist.join(", "), placeholder: "tt0903747, kitsu:7442" });
    blocklist.addEventListener("change", () => save({ blocklist: blocklist.value.split(",") }));

    panel.replaceChildren(
        createSubsectionTitle(tx.title),
        toggle("privacy", tx.privacy, cfg.privacy, (on) => save({ privacy: on }), tx.privacyDesc),
        createOptionRow({ label: tx.blocklist, description: tx.blocklistDesc, content: blocklist }),
        createSelectOption({
            id: "discordCard-blockMode",
            label: tx.blockMode,
            options: [{ value: "privacy", label: tx.blockModePrivacy }, { value: "hide", label: tx.blockModeHide }],
            value: cfg.blockMode,
            onChange: (v) => save({ blockMode: v === "hide" ? "hide" : "privacy" }),
        }).row,
        hide("hideMovies", tx.hideMovies, ["movie"]),
        hide("hideSeries", tx.hideSeries, ["series"]),
        hide("hideTv", tx.hideTv, ["tv", "channel"]),
        toggle("menu", tx.showInMenu, cfg.showInMenu, (on) => save({ showInMenu: on }), tx.showInMenuDesc),
        toggle("devices", tx.otherDevices, cfg.otherDevices, (on) => save({ otherDevices: on }), tx.otherDevicesDesc),
        createSelectOption({
            id: "discordCard-language",
            label: tx.language,
            options: [{ value: "auto", label: tx.languageAuto }, ...LANGS.map((l) => ({ value: l, label: LANG_NAMES[l] }))],
            value: cfg.language,
            onChange: (v) => save({ language: v as CardSettings["language"] }),
        }).row,
    );
    return panel;
}
