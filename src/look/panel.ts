// SPDX-License-Identifier: GPL-3.0-only
// Settings > Themes: the layout options, under the colors.
import { createOptionRow, createSubsectionTitle, createToggleOption } from "../components/ui-controls/uiControls";
import { changeLook, currentLook } from "./apply";
import type { Look } from "./settings";
import { lookTexts } from "./texts";
import { openWelcome } from "./welcome";

export function createLookPanel(): HTMLElement {
    const tx = lookTexts();
    const panel = document.createElement("div");
    panel.id = "voidLookPanel";
    const toggle = (key: keyof Look, label: string, description: string) =>
        createToggleOption({ id: `voidLook-${key}`, label, description, checked: currentLook()[key], onChange: (on) => changeLook({ [key]: on }) }).row;
    const open = document.createElement("div");
    open.className = "enhanced-button";
    open.tabIndex = 0;
    open.setAttribute("role", "button");
    open.textContent = tx.open;
    open.addEventListener("click", () => openWelcome());
    open.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openWelcome(); } });
    panel.append(
        createSubsectionTitle(tx.layout),
        toggle("wideCovers", tx.wide, tx.wideDesc),
        toggle("coverInfo", tx.info, tx.infoDesc),
        toggle("topMenu", tx.top, tx.topDesc),
        toggle("sources", tx.sources, tx.sourcesDesc),
        createOptionRow({ label: tx.again, description: tx.againDesc, content: open }),
    );
    return panel;
}
