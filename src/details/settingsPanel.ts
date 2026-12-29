// SPDX-License-Identifier: GPL-3.0-only
// Settings > Integrations: the option and the TMDB key.
import { ipcRenderer, shell } from "electron";
import { createButton, createOptionRow, createSubsectionTitle, createTextInput, createToggleOption } from "../components/ui-controls/uiControls";
import { forkLang } from "../look/texts";
import { DETAILS_KEY, detailsOn, refreshDetails } from "./page";
import { DETAILS_TEXTS, TMDB_NOTICE } from "./texts";

const KEY_PAGE = "https://www.themoviedb.org/settings/api";
const LOGO = "https://www.themoviedb.org/assets/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg";

export function createDetailsSettings(): HTMLElement {
    const panel = document.createElement("div");
    panel.id = "voidDetailsPanel";
    void render(panel);
    return panel;
}

export async function render(panel: HTMLElement, message = ""): Promise<void> {
    const hasKey = await ipcRenderer.invoke("details:has-key").catch(() => false) as boolean;
    const tx = DETAILS_TEXTS[forkLang()];
    const input = createTextInput({ id: "voidDetails-key", placeholder: tx.placeholder });
    input.type = "password"; // not shown to whoever looks at the screen

    const save = async (value: string) => {
        status.textContent = tx.checking;
        const answer = await ipcRenderer.invoke("details:set-key", value).catch(() => "offline") as "ok" | "removed" | "refused" | "offline";
        if (answer === "ok" || answer === "removed") {
            refreshDetails();
            await render(panel, tx[answer]);
        } else status.textContent = tx[answer];
    };
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && input.value.trim()) void save(input.value); });

    const controls = document.createElement("div");
    controls.style.cssText = "display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;justify-content:flex-end";
    if (hasKey) controls.append(createButton({ id: "voidDetails-remove", label: tx.remove, onClick: () => save("") }));
    else {
        controls.append(
            input,
            createButton({ id: "voidDetails-save", label: tx.save, onClick: () => { if (input.value.trim()) void save(input.value); } }),
            createButton({ id: "voidDetails-create", label: tx.create, title: KEY_PAGE, onClick: () => { void shell.openExternal(KEY_PAGE); } }),
        );
    }
    const status = document.createElement("div");
    status.id = "voidDetails-status";
    status.setAttribute("role", "status");
    status.style.cssText = "margin:.25rem .2rem .5rem;font-size:.9rem;opacity:.85";
    status.textContent = message;

    // Asked for by TMDB: its logo and this sentence, near where its data is turned on
    const credit = document.createElement("div");
    credit.style.cssText = "display:flex;align-items:center;gap:.75rem;margin:.25rem .2rem 1rem;font-size:.8rem;opacity:.75";
    const logo = document.createElement("img");
    logo.src = LOGO;
    logo.alt = "TMDB";
    logo.style.cssText = "height:.7rem;flex:none";
    credit.append(logo, TMDB_NOTICE);

    panel.replaceChildren(
        createSubsectionTitle(tx.title),
        createToggleOption({
            id: "voidDetails-on", label: tx.on, description: tx.onDesc, checked: detailsOn(),
            onChange: (on) => { localStorage.setItem(DETAILS_KEY, on ? "on" : "off"); refreshDetails(); },
        }).row,
        createOptionRow({ label: tx.key, description: hasKey ? tx.keySaved : tx.keyDesc, content: controls }),
        status,
        credit,
    );
}
