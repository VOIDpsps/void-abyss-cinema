// SPDX-License-Identifier: GPL-3.0-only
// Shortcuts at the end of the menu of the account picture: themes, the year, the downloads, and the Discord card.
import { createToggle } from "../components/ui-controls/uiControls";
import { cardOn, ROW_TEXTS, turnCard } from "../discord-card/integrationsRow";
import { t } from "../i18n/translate";
import { forkLang } from "../look/texts";
import { getDownloadIcon, getThemeIcon } from "../utils/icons";
import { openRecap } from "../recap/page";
import { RECAP_TEXTS } from "../recap/texts";
import { pageHref } from "./menus";

const CARD_ICON = '<svg viewBox="0 0 24 24" class="icon"><path fill="currentColor" fill-rule="evenodd" d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm1.500 4v8h5V8h-5Zm7.500 1v2h6V9h-6Zm0 4v2h4v-2h-4Z"/></svg>';

const RECAP_ICON = '<svg viewBox="0 0 24 24" class="icon"><path fill="currentColor" d="M4 13h4v7H4v-7Zm6-9h4v16h-4V4Zm6 5h4v11h-4V9Z"/></svg>';

function fill(menu: Element): void {
    if (menu.querySelector("[data-void-menu]")) return;
    const section = menu.querySelector<HTMLElement>(':scope > [class*="nav-menu-section-"]:last-child');
    const sample = section?.querySelector<HTMLElement>('a[class*="nav-menu-option-container-"]');
    const icon = sample?.querySelector("svg");
    const label = sample?.querySelector<HTMLElement>('[class*="nav-menu-option-label-"]');
    if (!section || !sample || !icon || !label) return;

    const option = (tag: "a" | "div", svg: string, text: string): HTMLElement => {
        const el = document.createElement(tag);
        el.className = sample.className;
        el.title = text;
        el.innerHTML = svg;
        el.firstElementChild?.setAttribute("class", icon.getAttribute("class") ?? "");
        const name = document.createElement("div");
        name.className = label.className;
        name.textContent = text;
        el.append(name);
        return el;
    };
    const themes = option("a", getThemeIcon(), t("Themes")) as HTMLAnchorElement;
    themes.href = pageHref("themes");
    themes.tabIndex = 0;

    const text = ROW_TEXTS[forkLang()].label;
    const card = option("div", CARD_ICON, text);
    const toggle = createToggle({ id: "voidMenuDiscord", title: text, checked: cardOn(), onChange: turnCard });
    card.append(toggle.el);

    const files = option("a", getDownloadIcon(), t("Downloads")) as HTMLAnchorElement;
    files.href = pageHref("downloads");
    files.tabIndex = 0;

    const recap = option("div", RECAP_ICON, RECAP_TEXTS[forkLang()].label);
    recap.tabIndex = 0;
    recap.setAttribute("role", "button");
    const open = () => {
        document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); // closes the menu
        openRecap();
    };
    recap.addEventListener("click", open);
    recap.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });

    const mine = document.createElement("div");
    mine.className = section.className;
    mine.dataset.voidMenu = "";
    mine.append(themes, files, recap, card);
    section.after(mine);
}

export function setupProfileMenu(): void {
    new MutationObserver((records) => {
        if (!records.some((r) => r.addedNodes.length)) return;
        const menu = document.querySelector('[class*="nav-menu-container-"]');
        if (menu) fill(menu);
    }).observe(document.body, { childList: true, subtree: true });
}
