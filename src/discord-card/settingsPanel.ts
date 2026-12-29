// SPDX-License-Identifier: GPL-3.0-only
// The options of this fork in Settings > General, in the card's language.
import { ipcRenderer } from "electron";
import { createOptionRow, createSelectOption, createSubsectionTitle, createTextInput, createToggleOption } from "../components/ui-controls/uiControls";
import DiscordPresence from "../core/DiscordPresence";
import { createDetailsSettings, render as renderDetails } from "../details/settingsPanel";
import { applyLanguage } from "../i18n/page";
import { CARD_IPC } from "./channels";
import type { CardSettings } from "./settings";
import { SKIP_KEY, skipMode } from "../skip/player";
import { SKIP_TEXTS } from "../skip/texts";
import { LANG_NAMES, LANGS, resolveLang, UI_TEXTS } from "./texts";

export async function appendCardSettings(category: HTMLElement): Promise<void> {
    const panel = document.createElement("div");
    const details = createDetailsSettings();
    category.append(panel, details);
    const system = await ipcRenderer.invoke(CARD_IPC.LANGUAGE).catch(() => navigator.language) as string;
    render(panel, system, () => void renderDetails(details));
}

function render(panel: HTMLElement, systemLanguage: string, onLanguage: () => void): void {
    const cfg = DiscordPresence.settings();
    const lang = cfg.language === "auto" ? resolveLang(systemLanguage) : cfg.language;
    const tx = UI_TEXTS[lang];
    const skip = SKIP_TEXTS[lang];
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
            onChange: (v) => {
                save({ language: v as CardSettings["language"] });
                render(panel, systemLanguage, onLanguage);
                applyLanguage();
                onLanguage();
            },
        }).row,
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
}
