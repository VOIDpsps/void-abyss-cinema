// SPDX-License-Identifier: GPL-3.0-only
// Everything that tells this fork apart from Stremio Enhanced. The files of the original import
// from here, so each of them changes by a line or two and merges stay easy (see FORK.md).

export const FORK = {
    NAME: "Void Stremio Cinema",
    /** Data folder, app name and package name: never shared with an installed Stremio Enhanced. */
    SLUG: "void-stremio-cinema",
    APP_ID: "io.github.voidpsps.void-stremio-cinema",
    AUTHOR: "VOIDpsps",
    AUTHOR_URL: "https://github.com/VOIDpsps",
    REPO_URL: "https://github.com/VOIDpsps/void-stremio-cinema",
    REPO_API: "https://api.github.com/repos/VOIDpsps/void-stremio-cinema",
    /** Discord application of this project, shown as "Watching Stremio". */
    DISCORD_CLIENT_ID: "1587195248851943476",
} as const;
