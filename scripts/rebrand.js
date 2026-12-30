// SPDX-License-Identifier: GPL-3.0-only
// Runs after tsc: shows the fork's name wherever the original's interface says "Stremio Enhanced".
// Doing it on dist keeps those source files identical to the original (no merge conflicts) and also
// covers texts the original adds later. Identifiers such as "stremio-enhanced-..." are not touched.
const fs = require("fs");
const path = require("path");

const dist = path.join(__dirname, "..", "dist");
const { FORK } = require(path.join(dist, "fork", "identity.js"));
const OWN = new Set(["fork", "discord-card"]); // these name the original on purpose (credits)

function walk(dir, top) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            if (!(top && OWN.has(entry.name))) walk(file, false);
        } else if (/\.(js|html)$/.test(entry.name)) {
            const text = fs.readFileSync(file, "utf8");
            // In scripts the apostrophe is written as an escape, valid inside any kind of quotes
            const name = file.endsWith(".js") ? FORK.NAME.replaceAll("'", "\\u0027") : FORK.NAME;
            // Its Server page is part of Stremio's here (src/fork/menus.ts)
            const next = text.replaceAll("Stremio Enhanced", name).replaceAll("Settings &gt; Enhanced &gt; Server", "Settings &gt; Streaming Server");
            if (next !== text) fs.writeFileSync(file, next);
        }
    }
}

walk(dist, true);

// The original's settings pages write in fixed white, which disappears in a light theme. Here that
// white becomes "--void-ink", which only the app's light themes set: everywhere else it stays white.
const INK = "var(--void-ink, 255, 255, 255)";
const PAGES = ["components/ui-controls/uiControlsStyles.js", "components/modal/modalStyles.js", "preload/ui/settings/settingsStyles.js"];
let inked = 0;
for (const page of PAGES) {
    const file = path.join(dist, page);
    const text = fs.readFileSync(file, "utf8");
    // Rule by rule: samples over a dark picture and colored buttons keep their white
    const next = text.replace(/([^{}]+)\{([^{}]*)\}/g, (rule, selector, body) => {
        if (/font-preview|variant-danger|-thumb\b(?!:)/.test(selector)) return rule;
        const lines = body.split("\n").map((line) => {
            if (line.includes("data:image")) return line;
            const out = line
                .replace(/rgba\(255, ?255, ?255, ?([\d.]+)\)/g, (_, a) => `rgba(${INK}, ${a})`)
                .replace(/^(\s*color:\s*)#(?:fff|ffffff)\b/i, `$1rgb(${INK})`)
                .replace(/^(\s*background-color:\s*)#1a1a24/, "$1var(--modal-background-color, #1a1a24)")
                .replace(/^(\s*background:\s*)rgba\(16, 15, 26, 0\.98\)/, "$1var(--void-popup, rgba(16, 15, 26, 0.98))");
            if (out !== line) inked++;
            return out;
        });
        return `${selector}{${lines.join("\n")}}`;
    });
    fs.writeFileSync(file, next);
}
// A change in the original that makes this stop matching must not go unnoticed
if (inked < 40) throw new Error(`Light themes: only ${inked} fixed whites found in the settings styles`);
