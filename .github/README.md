<p align="center"><img src="../images/icon.png" alt="" width="128"></p>
<h1 align="center">Void Stremio Cinema</h1>

> **Unofficial.** This is a community project. It is not affiliated with, endorsed by or sponsored by Stremio or Discord. Stremio is a trademark of Smart Code OOD; Discord is a trademark of Discord Inc.

A fork of [**Stremio Enhanced**](https://github.com/REVENGE977/stremio-enhanced) by [REVENGE977](https://github.com/REVENGE977) with the Discord card of [StremioRPC](https://github.com/VOIDpsps/stremio-discord-rpc) built in. Player, themes, plugins, downloads and everything else come from Stremio Enhanced: see [its README](../README.md), and please support [the original project](https://github.com/REVENGE977/stremio-enhanced).

## What is different

- **Discord card:** episode name, "3 of 13", links, buttons and its own badges.
- **Paused as text:** "Paused at 44:20 of 2:39:00", with a clock that counts the pause.
- **Privacy:** privacy mode, blocklist and hidden types.
- **7 languages**, following the system: Português, English, Español, Français, Deutsch, Italiano, 日本語.
- **Other devices** (off by default): what you watch on a phone or TV with the same Stremio account.
- Discord's limit of 5 updates every 20 s is respected, and the card comes back when Discord restarts.

Turn it on in **Settings → General → Discord Rich Presence**. The options are right below it.

Intro skipping is not part of this fork: use the AniSkip or TheIntroDB plugins of Stremio Enhanced.

### Other devices: limits

Stremio syncs every 3 minutes while playing and when the video stops, but not when it resumes. So the card goes away when you pause and can take up to 3 minutes to come back. It works while this app is open, also in the tray. This PC always comes first.

### Your data

- The card's code never writes your Stremio session to disk or to the log. While "other devices" is on, it is kept in memory and sent only to `api.strem.io`. The Stremio page inside the app keeps its own sign-in, as in any browser.
- Titles missing details are looked up on Stremio's Cinemeta by their ID.
- What the card shows goes to the Discord app on this PC.

Settings, themes and plugins live in `%APPDATA%\void-stremio-cinema`, apart from Stremio Enhanced. To bring settings over, export them there and import them here (Settings → General).

## Building

```
npm ci
npm run dev             # run
npm test                # unit tests
npm run test:e2e:card   # the card in the real app, offline (needs ffmpeg; close Discord first)
npm run build:win:x64   # installer and portable, on Windows
```

How the fork is organized and how to bring in updates: [FORK.md](../FORK.md).

## License

- The app as a whole is distributed under the **GPL-3.0** ([COPYING](../COPYING)).
- The code of Stremio Enhanced stays under the **MIT** license, © 2026 REVENGE977 ([LICENSE.md](../LICENSE.md)).
- Files marked `SPDX-License-Identifier: GPL-3.0-only` are this fork's. Part of them is ported from StremioRPC, a derivative of Loukious's *StremioDiscordRichPresence* (GPL-3.0).
