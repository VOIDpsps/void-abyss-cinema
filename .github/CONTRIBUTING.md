# Contributing to The Void's Abyss Cinema

Thank you for your interest! This is a fork of [Stremio Enhanced](https://github.com/REVENGE977/stremio-enhanced), so first see where your report or change belongs.

## Here or in the original project?

| About | Where |
|---|---|
| Discord card, privacy, other devices, skipping intros, the tray icon, the installer or updates of this app | [Issues of this repository](https://github.com/VOIDpsps/void-abyss-cinema/issues) |
| Player, subtitles, themes, plugins, downloads, controller | If it also happens in Stremio Enhanced, [its issues](https://github.com/REVENGE977/stremio-enhanced/issues). If it only happens here, or you are not sure, open it here |

Please do not report problems of this fork to the author of Stremio Enhanced.

## Reporting bugs

Search the [existing issues](https://github.com/VOIDpsps/void-abyss-cinema/issues) first. Then include:

- Windows version and app version (Settings → Client Updates)
- Steps to reproduce, what you expected and what happened
- Whether it also happens in Stremio Enhanced, if you can check
- Screenshots or logs, if possible. Remove anything personal, such as links to your streams

Issues in English or Portuguese are welcome.

## Suggesting improvements

Check the [issues](https://github.com/VOIDpsps/void-abyss-cinema/issues) to avoid duplicates, then describe the idea and why it would be useful.

## Pull requests

1. For anything big, open an issue first.
2. Read [FORK.md](../FORK.md): new code goes in the fork's own folders, and the files of the original change as little as possible.
3. Create your branch from `main`, and test with `npm run dist`, `npm test` and `npm run test:e2e:card`.
4. Your contribution is licensed under the [GPL-3.0](../LICENSE).

Translations live in `src/discord-card`, `src/skip`, `src/look`, `src/themes`, `src/details` and `src/i18n`; corrections from native speakers are welcome.

Everyone is expected to follow the [community rules](CODE_OF_CONDUCT.md).
