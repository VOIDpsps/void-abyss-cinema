// SPDX-License-Identifier: GPL-3.0-only
// Writes the winget manifests of a published version, from what is in its release.
// Usage: node scripts/winget.js 0.5.0 out-folder
const { mkdirSync, writeFileSync } = require("fs");
const { join } = require("path");

const ID = "VOIDpsps.VoidsAbyssCinema";
const REPO = "https://github.com/VOIDpsps/void-abyss-cinema";
// How the app is registered in Windows. It comes from "appId" in package.json, the same in every version;
// without it winget doesn't find the installed app to update or remove.
const PRODUCT_CODE = "2a5be52b-e70e-58bc-a386-2ecdf83ddee7";
const SCHEMA = "1.28.0";

function manifests(version, release) {
    const setup = release.assets.find((asset) => asset.name === `The.Voids.Abyss.Cinema.Setup.${version}.exe`);
    if (!setup || !/^sha256:[0-9a-f]{64}$/.test(setup.digest || "")) throw new Error(`No installer with a SHA-256 in ${version}.`);

    const file = (type, body) => [
        `# yaml-language-server: $schema=https://aka.ms/winget-manifest.${type}.${SCHEMA}.schema.json`,
        `PackageIdentifier: ${ID}`,
        `PackageVersion: ${version}`,
        ...body,
        `ManifestType: ${type}`,
        `ManifestVersion: ${SCHEMA}`,
        "",
    ].join("\n");

    return {
        [`${ID}.yaml`]: file("version", ["DefaultLocale: en-US"]),
        [`${ID}.installer.yaml`]: file("installer", [
            "InstallerType: nullsoft",
            "Scope: user",
            "InstallModes:",
            "  - interactive",
            "  - silent",
            "UpgradeBehavior: install",
            `ProductCode: ${PRODUCT_CODE}`,
            "Protocols:",
            "  - stremio",
            `ReleaseDate: ${release.published_at.slice(0, 10)}`,
            "AppsAndFeaturesEntries:",
            `  - DisplayName: The Void's Abyss Cinema ${version}`,
            "    Publisher: VOIDpsps",
            `    ProductCode: ${PRODUCT_CODE}`,
            "Installers:",
            "  - Architecture: x64",
            `    InstallerUrl: ${setup.browser_download_url}`,
            `    InstallerSha256: ${setup.digest.slice(7).toUpperCase()}`,
        ]),
        [`${ID}.locale.en-US.yaml`]: file("defaultLocale", [
            "PackageLocale: en-US",
            "Publisher: VOIDpsps",
            "PublisherUrl: https://github.com/VOIDpsps",
            `PublisherSupportUrl: ${REPO}/issues`,
            `PrivacyUrl: ${REPO}#your-data`,
            "PackageName: The Void's Abyss Cinema",
            `PackageUrl: ${REPO}`,
            "License: GPL-3.0-only",
            `LicenseUrl: ${REPO}/blob/main/LICENSE`,
            "ShortDescription: Unofficial Stremio client for Windows, with a Discord card, automatic skipping and themes.",
            "Description: |-",
            "  The Void's Abyss Cinema is an unofficial Stremio client based on Stremio Enhanced. It shows what you watch on Discord, skips intros, recaps and credits, and adds themes, subtitle tools and title details.",
            "  To play streams it uses Stremio Service, which the app can install on the first start.",
            "  Independent project, not affiliated with Stremio, Stremio Enhanced or Discord.",
            "Moniker: voids-abyss-cinema",
            "Tags:",
            "  - discord-rich-presence",
            "  - media-player",
            "  - mpv",
            "  - stremio",
            `ReleaseNotesUrl: ${REPO}/releases/tag/v${version}`,
        ]),
    };
}

module.exports = { manifests };

if (require.main === module) {
    (async () => {
        const [version, folder] = process.argv.slice(2);
        if (!/^\d+\.\d+\.\d+$/.test(version || "") || !folder) throw new Error("Usage: node scripts/winget.js 0.5.0 out-folder");
        const headers = process.env.GH_TOKEN ? { authorization: `Bearer ${process.env.GH_TOKEN}` } : {};
        const answer = await fetch(`https://api.github.com/repos/VOIDpsps/void-abyss-cinema/releases/tags/v${version}`, { headers });
        if (!answer.ok) throw new Error(`GitHub answered ${answer.status} for v${version}.`);
        mkdirSync(folder, { recursive: true });
        for (const [name, text] of Object.entries(manifests(version, await answer.json()))) writeFileSync(join(folder, name), text);
    })().catch((error) => { console.error(error.message); process.exit(1); });
}
