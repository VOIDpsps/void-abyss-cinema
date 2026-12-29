<p align="center"><img src="../images/icon.png" alt="" width="128"></p>
<h1 align="center">The Void's Abyss Cinema</h1>
<p align="center">An unofficial Stremio client with a better Discord card and automatic intro skipping · <a href="../README.pt-BR.md">Leia em português</a></p>

> **Unofficial.** This is a community project. It is not affiliated with, endorsed by or sponsored by Stremio or Discord. Stremio is a trademark of Smart Code OOD; Discord is a trademark of Discord Inc.

A fork of [**Stremio Enhanced**](https://github.com/REVENGE977/stremio-enhanced) by [REVENGE977](https://github.com/REVENGE977) with the features of [StremioRPC](https://github.com/VOIDpsps/stremio-discord-rpc) built in. Player, themes, plugins, downloads and everything else come from Stremio Enhanced: see [its README](../README.md), and please support [the original project](https://github.com/REVENGE977/stremio-enhanced).

![Discord card: watching, paused and in the menu](../docs/discord-card.png)

<sub>Watching, paused and in the menu. Shown in Portuguese; the card follows your language.</sub>

## What is different

- **Discord card:** episode name, "3 of 13", links, buttons and its own badges.
- **Paused as text:** "Paused at 44:20 of 2:39:00", with a clock that counts the pause.
- **Intros and recaps skipped automatically**, with a button to go back. It can also be just a button, or off.
- **Privacy:** privacy mode, blocklist and hidden types.
- **7 languages**, following the system: Português, English, Español, Français, Deutsch, Italiano, 日本語.
- **Other devices** (off by default): what you watch on a phone or TV with the same Stremio account.
- **One tray icon on Windows:** the streaming server of Stremio Service runs without its own.

Everything is in **Settings → General**. The Discord card is off until you turn on **Discord Rich Presence** there.

## Installing (Windows)

Download the installer (`Setup`) or the portable version from [Releases](https://github.com/VOIDpsps/voids-abyss-cinema/releases). On the first start, choose **Stremio Service**: it is what plays the streams, and the app installs it if needed.

The app is not signed, so Windows SmartScreen may warn you. Compare the file with the `SHA256SUMS.txt` of the release, or build it yourself.

## Good to know

**Skipping:** the times are submitted by the communities of [TheIntroDB](https://theintrodb.org) (series) and [AniSkip](https://api.aniskip.com/api-docs) (anime from Kitsu or MyAnimeList catalogs), so not every episode has them and some may be off. If the TheIntroDB or AniSkip plugin is on, there is no second button.

**Other devices:** Stremio syncs every 3 minutes while playing and when the video stops, but not when it resumes. So the card goes away when you pause and can take up to 3 minutes to come back. It works while this app is open, also in the tray. This PC always comes first.

**Your data**
- The card's code never writes your Stremio session to disk or to the log. While "other devices" is on, it is kept in memory and sent only to `api.strem.io`. The Stremio page inside the app keeps its own sign-in, as in any browser.
- While skipping is on, TheIntroDB or AniSkip receive the title's ID and the episode number (for Kitsu titles, Kitsu receives the ID too).
- Titles missing details are looked up on Stremio's Cinemeta by their ID.
- What the card shows goes to the Discord app on this PC.

Settings, themes and plugins live in `%APPDATA%\voids-abyss-cinema`, apart from Stremio Enhanced. To bring settings over, export them there and import them here (Settings → General).

## Building

```
npm ci
npm run dev             # run
npm test                # unit tests
npm run test:e2e:card   # card and skipping in the real app, offline (needs ffmpeg; close Discord first)
npm run build:win:x64   # installer and portable, on Windows
```

How the fork is organized, how to bring in updates and how to release: [FORK.md](../FORK.md). Changes: [CHANGES.md](../CHANGES.md).

## License

- The app as a whole is distributed under the **GPL-3.0** ([COPYING](../COPYING)).
- The code of Stremio Enhanced stays under the **MIT** license, © 2026 REVENGE977 ([LICENSE.md](../LICENSE.md)).
- Files marked `SPDX-License-Identifier: GPL-3.0-only` are this fork's. Part of them is ported from StremioRPC, a derivative of Loukious's *StremioDiscordRichPresence* (GPL-3.0).
