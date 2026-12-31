// SPDX-License-Identifier: GPL-3.0-only
// Page side: translates the pages, windows and menus of the original as they appear. A mutation
// observer runs before the screen is painted, so English never shows first. Only the elements the
// original creates are touched, never Stremio's own.
import { ipcRenderer } from "electron";
import { forkLang } from "../look/texts";
import { languageChanged } from "./live";
import { isEnglish, setLang, t, tHtml } from "./translate";

export const LANG_IPC = "fork:language";

const ROOTS = [
    "#enhanced", "[data-enhanced-nav]", "[data-enhanced-hub-nav]", "[data-enhanced-search-result]",
    ".enhanced-modal-backdrop", "#subfontDropdown", "#stremio-enhanced-subsync-picker", "#stremio-enhanced-subsync-menu-btn", "#stremio-enhanced-shader-popover",
    "[data-enhanced-download-option]", ".void-dl", "[data-enhanced-download-id] [data-state]",
].join(",");
// Written by other people: names, release notes, subtitles, and the panels of this fork
const LEFT_ALONE = ".enhanced-mod-name, .enhanced-download-name, .enhanced-download-version, .enhanced-mod-version, .enhanced-markdown, .subsync-cue-text, .enhanced-font-item-name, #voidLookPanel, script, style, textarea";
const ATTRIBUTES = ["title", "aria-label", "placeholder"];

/** What was in English, to change language without reopening the page. */
const before = new WeakMap<Node, { from: string; to: string }>();
const remember = (node: Node, now: string, translate: (en: string) => string | null): string | null => {
    const known = before.get(node);
    const from = known?.to === now ? known.from : now;
    const to = translate(from) ?? from;
    if (to === from) before.delete(node);
    else before.set(node, { from, to });
    return to === now ? null : to;
};

function translateElement(el: Element): void {
    for (const name of ATTRIBUTES) {
        const value = el.getAttribute(name);
        // The Install button of the marketplace is recognized by its title
        if (!value || (name === "title" && el.classList.contains("modActionBtn"))) continue;
        const attr = el.getAttributeNode(name)!;
        const next = remember(attr, value, t);
        if (next !== null) el.setAttribute(name, next);
    }
}

function translateTree(root: Node): void {
    if (root instanceof Text) {
        const parent = root.parentElement;
        if (!parent || parent.closest(LEFT_ALONE)) return;
        const next = remember(root, root.data, t);
        if (next !== null) root.data = next;
        return;
    }
    if (!(root instanceof Element) || root.matches(LEFT_ALONE)) return;
    translateElement(root);
    // A sentence with bold parts is one text
    if (root.firstElementChild && root.childNodes.length > 1 && root.childElementCount < 12 && (root.textContent?.length ?? 0) < 600) {
        const next = remember(root, root.innerHTML, tHtml);
        if (next !== null) {
            root.innerHTML = next;
            before.set(root, { from: before.get(root)?.from ?? next, to: root.innerHTML });
            return;
        }
        if (before.has(root)) return; // already translated as a whole
    }
    for (const child of Array.from(root.childNodes)) translateTree(child);
}

function onMutations(records: MutationRecord[]): void {
    if (isEnglish()) return;
    for (const { type, target, addedNodes, attributeName } of records) {
        const at = target instanceof Element ? target : target.parentElement;
        if (!at?.isConnected) continue;
        const inside = at.closest(ROOTS) !== null;
        if (type === "attributes") {
            if (inside && attributeName) translateElement(at);
            continue;
        }
        for (const node of addedNodes) {
            if (inside) translateTree(node);
            else if (node instanceof Element) {
                if (node.matches(ROOTS)) translateTree(node);
                else if (node.firstElementChild) for (const el of node.querySelectorAll(ROOTS)) translateTree(el);
            }
        }
    }
}

let observing = false;

/** Call at the start; then it follows the language of Stremio by itself. */
export function applyLanguage(): void {
    const lang = forkLang();
    const changed = setLang(lang);
    ipcRenderer.send(LANG_IPC, lang);
    if (!observing) {
        observing = true;
        window.addEventListener("stremio-enhanced-profile-changed", applyLanguage); // see profileSyncBridge.ts
        new MutationObserver(onMutations).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ATTRIBUTES });
    }
    if (!changed) return;
    for (const el of document.querySelectorAll(ROOTS)) translateTree(el);
    languageChanged();
}
