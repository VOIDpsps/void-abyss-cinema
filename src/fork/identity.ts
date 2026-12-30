// SPDX-License-Identifier: GPL-3.0-only
// Everything that tells this fork apart from Stremio Enhanced. The files of the original import
// from here, so each of them changes by a line or two and merges stay easy (see FORK.md).

export const FORK = {
    NAME: "The Void's Abyss Cinema",
    /** Data folder, app name and package name: never shared with an installed Stremio Enhanced. */
    SLUG: "voids-abyss-cinema",
    APP_ID: "io.github.voidpsps.voids-abyss-cinema",
    AUTHOR: "VOIDpsps",
    AUTHOR_URL: "https://github.com/VOIDpsps",
    REPO_URL: "https://github.com/VOIDpsps/void-abyss-cinema",
    PRIVACY_URL: "https://github.com/VOIDpsps/void-abyss-cinema/blob/main/PRIVACY.md",
    REPO_API: "https://api.github.com/repos/VOIDpsps/void-abyss-cinema",
    /** Discord application of this project; its name is the first line of the card. StremioRPC has another. */
    DISCORD_CLIENT_ID: "1587848593283481622",
    /** The original also ships preview builds. This project does not, so that setting is hidden. */
    PREVIEW_BUILDS: false as boolean,
} as const;
