// SPDX-License-Identifier: GPL-3.0-only
// Three choices, each shown on and off: on the first start, and once after an update that brings
// something new to choose (WELCOME_VERSION).
import { STORAGE_KEYS } from "../constants";
import { applyThemeAPI } from "../preload/api/applyTheme";
import { colorGrids } from "../themes/panel";
import { changeLook, currentLook } from "./apply";
import { createMock, MOCK_STYLE } from "./mock";
import { WELCOME_KEY, WELCOME_VERSION, type Look } from "./settings";
import { lookTexts } from "./texts";

const ID = "voidWelcome";
const STYLE = `${MOCK_STYLE}
#${ID}{position:fixed;inset:0;margin:auto;width:min(46rem,calc(100vw - 3rem));height:fit-content;max-height:calc(100vh - 3rem);overflow-y:auto;padding:2rem;border-radius:1.25rem;color:var(--foreground-color-primary);background:var(--modal-background-color);box-shadow:0 1.5rem 4rem var(--drop-shadow-color,rgba(0,0,0,.6))}
#${ID}:not([open]){display:none}
#${ID}::backdrop{background:rgba(0,0,0,.35)}
#${ID} *{overflow:visible}
#${ID} .void-mock{overflow:hidden}
#${ID} h2{font-size:1.75rem;font-weight:700;letter-spacing:-.02em}
#${ID} p{margin-top:.4rem;line-height:1.5;color:var(--foreground-color-secondary)}
#${ID} .void-body{display:flex;flex-direction:column;gap:.75rem;margin:1.5rem 0}
#${ID} .void-pair{display:grid;grid-template-columns:1fr 1fr;gap:1.25rem}
#${ID} .void-pair button{display:flex;flex-direction:column;gap:.7rem;cursor:pointer;font-weight:600;text-align:left;color:inherit}
#${ID} .void-pair button .void-mock{outline:1px solid color-mix(in srgb,var(--foreground-color-primary) 18%,transparent)}
#${ID} .void-pair button:hover .void-mock{outline:2px solid color-mix(in srgb,var(--foreground-color-primary) 45%,transparent)}
#${ID} .void-pair button[aria-pressed=true] .void-mock,#${ID} .void-pair button:focus-visible .void-mock{outline:3px solid var(--accent-background-color)}
#${ID} .void-swatch{height:3.6rem}
#${ID} .enhanced-subsection-title{margin:.5rem 0 0;font-size:.95rem;letter-spacing:0;text-transform:none;font-weight:600;color:var(--foreground-color-secondary)}
#${ID} footer{display:flex;align-items:center;gap:.75rem}
#${ID} footer small{flex:1;font-size:.875rem;line-height:1.4;color:var(--foreground-color-secondary)}
#${ID} .void-btn{padding:.7rem 1.4rem;border-radius:2rem;cursor:pointer;font-weight:600;color:inherit;background:var(--surface-background-color)}
#${ID} .void-btn.main{color:var(--accent-foreground-color,#fff);background:var(--accent-background-color)}
#${ID} .void-btn:focus-visible{outline:2px solid var(--foreground-color-primary);outline-offset:2px}
#${ID} .void-btn[aria-pressed=true]{box-shadow:0 0 0 3px var(--accent-background-color)}
`;

export function setupWelcome(): void {
    if (localStorage.getItem(WELCOME_KEY) === WELCOME_VERSION) return;
    // Only on a home screen with something on it: not over the login, the player or a link just opened
    const timer = setInterval(() => {
        if (!/^(#\/?)?(\?.*)?$/.test(location.hash) || document.querySelector("dialog[open], .enhanced-modal-backdrop")) return;
        if (!document.querySelector('[class*="board-content"] [class*="meta-item-container"]')) return;
        clearInterval(timer);
        openWelcome();
    }, 1000);
}

export function openWelcome(): void {
    document.getElementById(ID)?.remove();
    const tx = lookTexts();
    const dialog = document.createElement("dialog");
    dialog.id = ID;
    dialog.setAttribute("aria-labelledby", `${ID}Title`);
    // Stremio listens to keys on the page (arrows, Esc, shortcuts): here they belong to the window
    dialog.addEventListener("keydown", (e) => e.stopPropagation());
    dialog.addEventListener("close", () => {
        localStorage.setItem(WELCOME_KEY, WELCOME_VERSION);
        dialog.remove();
    });
    let step = 0;

    const button = (label: string, main: boolean, onClick: () => void) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = main ? "void-btn main" : "void-btn";
        b.textContent = label;
        b.addEventListener("click", onClick);
        return b;
    };
    const pair = (key: "wideCovers" | "topMenu") => {
        const box = document.createElement("div");
        box.className = "void-pair";
        for (const on of [false, true]) {
            const look: Look = { ...currentLook(), [key]: on };
            const b = document.createElement("button");
            b.type = "button";
            b.dataset.choice = `${key}:${on}`;
            b.setAttribute("aria-pressed", String(currentLook()[key] === on));
            const label = document.createElement("span");
            label.textContent = on ? tx.on : tx.off;
            b.append(createMock(look), label);
            b.addEventListener("click", () => { changeLook({ [key]: on }); render(`[data-choice="${key}:${on}"]`); });
            box.append(b);
        }
        return [box];
    };
    const colors = () => {
        const current = localStorage.getItem(STORAGE_KEYS.CURRENT_THEME) ?? "Default";
        const use = (theme: string) => void applyThemeAPI.applyTheme(theme).then(() => standard.setAttribute("aria-pressed", String(theme === "Default")));
        const standard = button(tx.standard, false, () => use("Default"));
        standard.style.alignSelf = "flex-start";
        standard.setAttribute("aria-pressed", String(current === "Default"));
        return [...colorGrids(current, use), standard];
    };
    const steps = [
        { title: tx.stepColor, text: tx.stepColorDesc, body: colors },
        { title: tx.wide, text: tx.wideDesc, body: () => pair("wideCovers") },
        { title: tx.top, text: tx.topDesc, body: () => pair("topMenu") },
    ];

    function render(focus = ".main"): void {
        const { title, text, body } = steps[step];
        const last = step === steps.length - 1;
        const style = document.createElement("style");
        style.textContent = STYLE;
        const h = document.createElement("h2");
        h.id = `${ID}Title`;
        h.textContent = step ? title : `${tx.welcome}: ${title.charAt(0).toLowerCase()}${title.slice(1)}`;
        const p = document.createElement("p");
        p.textContent = text;
        const content = document.createElement("div");
        content.className = "void-body";
        content.append(...body());
        const footer = document.createElement("footer");
        const note = document.createElement("small");
        note.textContent = `${step + 1}/${steps.length}. ${tx.later}`;
        footer.append(note, step ? button(tx.back, false, () => { step--; render(); }) : button(tx.skip, false, () => dialog.close()));
        footer.append(button(last ? tx.finish : tx.next, true, () => { if (last) dialog.close(); else { step++; render(); } }));
        dialog.replaceChildren(style, h, p, content, footer);
        dialog.querySelector<HTMLElement>(focus)?.focus();
    }
    document.body.append(dialog);
    render();
    dialog.showModal();
    dialog.querySelector<HTMLElement>(".main")?.focus();
}
