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
            const next = text.replaceAll("Stremio Enhanced", name);
            if (next !== text) fs.writeFileSync(file, next);
        }
    }
}

walk(dist, true);
