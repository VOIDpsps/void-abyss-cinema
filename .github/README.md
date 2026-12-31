<p align="center"><img src="../images/icon.png" alt="" width="128"></p>
<h1 align="center">The Void's Abyss Cinema</h1>
<p align="center"><b>The world fades. The film begins.</b></p>
<p align="center">An unofficial Stremio client for Windows, with sources by quality, downloads, themes and a rich Discord card · <a href="../README.pt-BR.md">Leia em português</a></p>

<p align="center">
<a href="https://github.com/VOIDpsps/void-abyss-cinema/releases/latest"><img src="https://img.shields.io/github/v/release/VOIDpsps/void-abyss-cinema?label=release&color=7B5BF5" alt="release"></a>
<a href="https://github.com/VOIDpsps/void-abyss-cinema/actions/workflows/fork-windows.yml"><img src="https://github.com/VOIDpsps/void-abyss-cinema/actions/workflows/fork-windows.yml/badge.svg" alt="Windows build"></a>
<img src="https://img.shields.io/badge/Windows-10%20%7C%2011%20x64-0078D4" alt="Windows 10 | 11, x64">
<a href="../LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0-blue" alt="GPL-3.0"></a>
</p>
<p align="center"><b><a href="https://github.com/VOIDpsps/void-abyss-cinema/releases/latest">⬇ Download the latest version</a></b></p>

<p align="center"><img src="../docs/home.jpg" alt="The home screen, with the menu at the top and wide covers"></p>
<p align="center"><sub>The Void theme, with the menu at the top, wide covers and Stremio's Spotlight turned on. Posters and pictures belong to their owners.</sub></p>

> **Unofficial.** This is a community project. It is not affiliated with, endorsed by or sponsored by Stremio or Discord. Stremio is a trademark of Smart Code OOD; Discord is a trademark of Discord Inc.

**Contents:** [Features](#features) · [Installing](#installing-windows) · [Settings](#settings) · [Questions](#questions) · [Your data](#your-data) · [Building](#building) · [Credits](#credits) · [License](#license)

![Discord card: watching, paused and in the menu](../docs/discord-card.png)

<sub>Watching, paused and in the menu. Shown in Portuguese; the card follows your language.</sub>

## Features

**Looks**
- **16 color themes of our own**, soft and easy to read: Void, Pink, Coral, Peach, Butter, Mint, Sky and Lavender, each dark and light. Or **pick any color**, and the app makes both versions from it.
- **Wide covers** in Continue Watching, with the episode and the minutes left.
- **Menu at the top** (off by default), for more room for the titles.
- **Subtitle styles** with a preview.
- **Title details:** the cast with photos, the synopsis in your language and similar titles on the page of each movie or series. Needs a free TMDB key.
- **Post-credits scenes:** the page of a movie says whether there is one, and the player tells you again when the credits begin, so you know if it is worth staying. Needs the same key.
- **A welcome** shows each choice on and off the first time; everything can be changed later in Settings > Themes.

<img src="../docs/wide-covers.jpg" alt="Wide covers in Continue Watching, with the side menu">

<sub>Wide covers with the side menu, in the Void theme.</sub>

<table>
<tr><td width="50%"><img src="../docs/theme-pink.jpg" alt="Pink, light"></td><td width="50%"><img src="../docs/theme-sky.jpg" alt="Sky, dark"></td></tr>
<tr><td width="50%"><img src="../docs/theme-lavender.jpg" alt="Lavender, dark"></td><td width="50%"><img src="../docs/theme-mint.jpg" alt="Mint, light"></td></tr>
<tr><td width="50%"><img src="../docs/theme-peach.jpg" alt="Peach, light"></td><td width="50%"><img src="../docs/theme-coral.jpg" alt="Coral, dark"></td></tr>
</table>

<sub>Pink, Sky, Lavender, Mint, Peach and Coral. Each color comes dark and light.</sub>

<table>
<tr><td width="50%"><img src="../docs/welcome.jpg" alt="The welcome"></td><td width="50%"><img src="../docs/settings-themes.jpg" alt="The color picker in Settings"></td></tr>
<tr><td align="center"><sub>The welcome, on the first start</sub></td><td align="center"><sub>Settings > Themes</sub></td></tr>
</table>

<img src="../docs/details.jpg" alt="The page of Night of the Living Dead, with the sources by quality, the cast and similar titles">

<sub>The page of a title: the cast and similar titles under it, and the sources by quality on the right. Posters and pictures belong to their owners.</sub>

**Your library**
- **Your year:** hours watched, favorite genres and what you watched the most, with a picture to share.
- **New episodes:** a Windows notification when an episode of a series in your library comes out (off by default).

<img src="../docs/year.jpg" alt="Your 2026: 186 hours watched, 23 movies and 7 series, favorite genres and the five titles watched the most" width="420">

<sub>Your year, with a real library.</sub>

**Discord card, skipping and privacy**
- **Discord card:** episode name, "3 of 13", links, buttons and its own badges.
- **Paused as text:** "Paused at 44:20 of 2:39:00", with a clock that counts the pause.
- **Skip intros, recaps and credits** with a button. If you prefer, intros and recaps can be skipped automatically, with a button to go back.
- **Closing to the tray pauses the video**, and the card stays as paused.
- **Privacy:** privacy mode, blocklist and hidden types.
- **7 languages**: Português, English, Español, Français, Deutsch, Italiano, 日本語. What the app adds follows the language chosen in Stremio (Settings → Interface). The Discord card has its own option and, on automatic, follows Windows.
- **Other devices** (off by default): what you watch on a phone or TV with the same Stremio account.
- **One tray icon on Windows:** the streaming server of Stremio Service runs without its own.

<img src="../docs/skip-button.png" alt="With automatic skipping on: the player after an intro was skipped, with the button to go back" width="600">

<sub>With automatic skipping on: "Intro skipped · Go back", in Portuguese.</sub>

**Video**
- **Embedded mpv player**, with hardware decoding and HDR, or the HTML5 player if you prefer.
- **Upscaling and sharpening shaders**, switched while you watch: Anime4K, FSRCNNX, ArtCNN and AMD CAS.
- **Smooth motion** (frame interpolation) and **aspect ratio** control, including crop to fill for ultrawide screens.
- **Picture-in-picture**, with a button in the player: a floating window over the others, which you can move and resize.
- **Seek bar** with preview thumbnails, the chapters of the file, and marks in the color of the theme for the opening, the recap, the credits and the scenes after them, when they are known.
- **The time the video ends** under its length, in 12 or 24 hours. A click changes the length to what is left.
- **Stats for Nerds:** codec, HDR, decoding and cache, live.
- **Your own `mpv.conf`**, if you already have one.

**Audio and subtitles**
- **Night Mode** evens out loud and quiet scenes; **Dialogue Boost** makes speech clearer.
- **One-click subtitle sync:** pick the line you just heard and the delay is fixed.
- **Subtitle font and size**, also for styled (ASS/SSA) subtitles.
- **Everything within reach:** the look of the subtitles, the audio mode, the aspect ratio and smooth motion change in the menus of the player, without stopping the video.
- **Audio delay**, for a TV or headphones that lag behind the picture, kept for each output.
- The **volume** is remembered.

<table>
<tr><td width="50%"><img src="../docs/player-subtitles.jpg" alt="The look of the subtitles, without leaving the player"></td><td width="50%"><img src="../docs/player-more.jpg" alt="Download, aspect ratio and smooth motion"></td></tr>
<tr><td align="center"><sub>The look of the subtitles, without leaving the player</sub></td><td align="center"><sub>Download, aspect ratio and smooth motion</sub></td></tr>
<tr><td width="50%"><img src="../docs/player-audio.jpg" alt="Night Mode and Dialogue Boost"></td><td width="50%"><img src="../docs/pip.jpg" alt="Picture-in-picture"></td></tr>
<tr><td align="center"><sub>Night Mode and Dialogue Boost</sub></td><td align="center"><sub>Picture-in-picture</sub></td></tr>
</table>

<sub>The film is Night of the Living Dead (1968), in the public domain.</sub>

**Playback**
- **Sources by quality:** a button for each quality (4K, 1080p...), with the most seeded sources first, and the audio, size and HDR in sight. The languages you chose in Stremio stand out, and in a long list the button of the open quality stays at the top.
- **Downloads:** save a video to your PC from the player or from the list of sources, with pause, progress and the folder you choose. Then it plays from there. This is a feature of this app, separate from Stremio's own downloads; download only what you have the right to.
- **Next episode prepared in the background**, whole or just its start, to begin without waiting, in the folder you choose (optional).
- **Streaming cache in the folder you choose**, for when the main drive is short of space.
- **External player:** VLC, MPV or PotPlayer. When it closes, Stremio remembers where you stopped.
- **Media keys** of the keyboard and the media controls of Windows.

<table>
<tr><td width="42%"><img src="../docs/sources.jpg" alt="Sources by quality"></td><td width="58%"><img src="../docs/downloads.jpg" alt="Downloads"></td></tr>
<tr><td align="center"><sub>Sources by quality</sub></td><td align="center"><sub>Downloads</sub></td></tr>
</table>

<sub>Shown in Portuguese, with invented titles and sites.</sub>

**Customization**
- **Themes and plugins**, installed from the community marketplace inside the app or from your own files. Plugins add things such as two subtitles at once and watching together.
- **Interface zoom** and **transparent window** for themes that support it (experimental).

**Controls and system**
- **Controllers:** Xbox, PlayStation, Switch and generic, with remappable buttons and a virtual mouse cursor (optional).
- **Full keyboard navigation**, and names for screen readers in all the settings.
- **Tray icon**, `stremio://` addon links and settings search.
- **Backup:** export and import your settings and those of the plugins.
- **Updates from inside the app**, with the release notes.
- **Streaming server:** Stremio Service or your own `server.js`, with status and reload in the settings.

<table>
<tr><td width="33%"><img src="../docs/player.jpg" alt="Subtitle styles and font"></td><td width="33%"><img src="../docs/marketplace.jpg" alt="Community themes and plugins"></td><td width="33%"><img src="../docs/controller.jpg" alt="Controller settings"></td></tr>
<tr><td align="center"><sub>Subtitle styles and font</sub></td><td align="center"><sub>Community themes and plugins</sub></td><td align="center"><sub>Controller settings</sub></td></tr>
</table>

To create your own theme or plugin, see [this wiki](https://github.com/REVENGE977/stremio-enhanced/wiki).

### Keyboard shortcuts of the player

| Keys | What they do |
|---|---|
| <kbd>I</kbd> | Stats for Nerds |
| <kbd>Shift</kbd>+<kbd>A</kbd> | Change the aspect ratio |
| <kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>→</kbd> | Previous / next chapter |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>N</kbd> | Change the audio mode |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> | Sync the subtitle |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>U</kbd> | Change the shader |
| <kbd>Ctrl</kbd>+<kbd>=</kbd> / <kbd>-</kbd> / <kbd>0</kbd> | Interface zoom, anywhere in the app |

Most of these need the embedded mpv, which is the default. The other shortcuts are Stremio's own: see **Settings → Shortcuts**.

## Installing (Windows)

You need Windows 10 or 11, 64-bit. For the card, the Discord desktop app must be open.

1. Download `The.Voids.Abyss.Cinema.Setup.X.Y.Z.exe` from the [latest release](https://github.com/VOIDpsps/void-abyss-cinema/releases/latest). You choose the folder, it needs no administrator, and it can update itself.
2. Open it. The app is not signed, so SmartScreen may warn you: **More info → Run anyway**. To check the file first, compare the result of `Get-FileHash <file>` in PowerShell with the `SHA256SUMS.txt` of the release.
3. On the first start, choose **Stremio Service**: it is what plays the streams, and the app installs it if needed.
4. Sign in to your Stremio account. For the card, turn on **Settings → Integrations → Show on Discord**.

**Updating:** the app checks for new versions when it opens and offers them in **Settings → Client Updates**.

**Coming from the portable file:** 0.5.2 is the last version that has one, and it does not offer newer versions by itself. Close it (also in the tray), run the installer and delete the old `.exe`. On the same PC and Windows account your settings and sign-in stay.

**Uninstalling:** Windows Settings → Apps. Your settings stay in `%APPDATA%\voids-abyss-cinema`; delete that folder to remove them too.

## Settings

The card and title details are in **Settings → Integrations**, and skipping is in **Settings → Player**. On those pages, Stremio's own options come first and the app's below them. The names follow your language.

<img src="../docs/settings.jpg" alt="Settings of the Discord card, in Portuguese" width="480">

| Setting | What it does | Default |
|---|---|---|
| Show on Discord | Turns the card on | Off |
| Card language | Follows the system, or one of the 7 | Automatic |
| Privacy mode | The card only says "Watching something on Stremio" | Off |
| Blocklist | Titles that must not show, by part of the name or ID | Empty |
| Blocked titles show | A generic card, or nothing | Generic card |
| Hide movies, series, TV and channels | No card for these types | Off |
| Show in the menu | Card while you browse the catalog | On |
| Show other devices | What you watch on a phone or TV | Off |
| Intros and recaps | Show a button, skip automatically, or off | Button |
| Cast, synopsis and similar titles | TMDB details on the page of each title | On, but only acts with a key |
| Tell me about new episodes (General) | A Windows notification for the series in your library | Off |

## Questions

<details>
<summary><b>The card does not show on Discord</b></summary>

- Turn on **Show on Discord** in Settings → Integrations, or in the menu of your account picture.
- Use the Discord desktop app on the same PC; the browser version does not work.
- In Discord, turn on **Settings → Activity Privacy → Share your detected activities with others**.
- Check whether the title is in the blocklist or its type is hidden.
</details>

<details>
<summary><b>An intro was not skipped, or was skipped at the wrong time</b></summary>

The times are submitted by the communities of [TheIntroDB](https://theintrodb.org) (series) and [AniSkip](https://api.aniskip.com/api-docs) (anime from Kitsu or MyAnimeList catalogs), so not every episode has them and some may be off. If automatic skipping is on, use the button to go back, or choose "Show a button" in the settings. Credits are never skipped automatically. If the TheIntroDB or AniSkip plugin is on, there is no second button.
</details>

<details>
<summary><b>The card of my phone or TV disappears</b></summary>

Stremio syncs every 3 minutes while playing and when the video stops, but not when it resumes. So the card goes away when you pause and can take up to 3 minutes to come back. It works while this app is open, also in the tray. This PC always comes first.
</details>

<details>
<summary><b>I closed the window and the app is still open</b></summary>

Closing sends it to the tray and pauses the video. To quit, use **Quit** in the menu of the tray icon.
</details>

<details>
<summary><b>A theme broke the screen and I cannot turn it off</b></summary>

Right-click the tray icon and choose **Use the Default Theme**.
</details>

<details>
<summary><b>This app or StremioRPC?</b></summary>

- **This app:** a complete Stremio client with the card and skipping built in.
- **[StremioRPC](https://github.com/VOIDpsps/stremio-discord-rpc):** if you prefer the official Stremio 5 app. It adds the card to it.

You do not need both.
</details>

<details>
<summary><b>I use Stremio Enhanced. Can I bring my settings?</b></summary>

Yes: export them there and import them here (Settings → General). The two apps keep separate settings, themes and plugins, so you can have both.
</details>

<details>
<summary><b>Is there a version for macOS or Linux?</b></summary>

No. Only Windows is built and tested here.
</details>

Something else? See [Support](SUPPORT.md) or open an [issue](https://github.com/VOIDpsps/void-abyss-cinema/issues), in English or Portuguese.

## Your data

- The card's code never writes your Stremio session to disk or to the log. While "other devices" is on, it is kept in memory and sent only to `api.strem.io`. The Stremio page inside the app keeps its own sign-in, as in any browser.
- While skipping is on, TheIntroDB or AniSkip receive the title's ID and the episode number (for Kitsu titles, Kitsu receives the ID too).
- Of a movie, TheIntroDB receives the ID, to mark where the credits begin. This is also off when skipping is off.
- Titles missing details, and the genres in "Your year", are looked up on Stremio's Cinemeta by their ID. The hours are worked out on this PC.
- With a TMDB key, TMDB receives the ID of the titles you open. The key is kept encrypted on this PC and is not part of the settings backup.
- What the card shows goes to the Discord app on this PC.
- Community **plugins** can reach everything in the app, including your Stremio account: only install the ones you trust.

The full list is in the [privacy policy](../PRIVACY.md).

## Building

```
npm ci
npm run dev             # run
npm test                # unit tests
npm run test:e2e:card   # card and skipping in the real app, offline (needs ffmpeg; close Discord first)
npm run build:win:x64   # installer, on Windows
```

How the fork is organized, how to bring in updates and how to release: [FORK.md](../FORK.md). Changes: [CHANGES.md](../CHANGES.md).

## Credits

- **[Stremio Enhanced](https://github.com/REVENGE977/stremio-enhanced)**, by [REVENGE977](https://github.com/REVENGE977): this app is a fork of it, and most of the code comes from there, including the player, themes, plugins, controller support and updates. If you like this app, please support the original too.
- **[StremioRPC](https://github.com/VOIDpsps/stremio-discord-rpc)**, also ours: where the Discord card and skipping come from. It started from Loukious's *StremioDiscordRichPresence*.
- **[TheIntroDB](https://theintrodb.org)** and **[AniSkip](https://api.aniskip.com/api-docs)**: the times of intros, recaps and credits, submitted by their communities.
- **[TMDB](https://www.themoviedb.org)**: cast, synopses and similar titles. This product uses the TMDB API but is not endorsed or certified by TMDB.
- **[mpv](https://mpv.io)**: the engine that plays the videos. The other libraries and their licenses are in [THIRD-PARTY.txt](../licenses/THIRD-PARTY.txt).

## License

- The app as a whole is distributed under the **GPL-3.0** ([LICENSE](../LICENSE)).
- The code of Stremio Enhanced stays under the **MIT** license, © 2026 REVENGE977 ([full text](../licenses/stremio-enhanced-MIT.txt)).
- Files marked `SPDX-License-Identifier: GPL-3.0-only` are this fork's, © 2026 VOIDpsps. Part of them is ported from StremioRPC, a derivative of Loukious's *StremioDiscordRichPresence* (GPL-3.0).
