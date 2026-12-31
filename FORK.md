# How this fork is organized

The goal is to change as little as possible in the files of Stremio Enhanced, so its updates keep merging.

| Where | What |
|---|---|
| `src/discord-card/` | The Discord card. New code, runs in the main process |
| `src/skip/` | Skipping intros and recaps |
| `src/cache-folder/` | Folder of the streaming cache, for servers that do not offer the choice (up to 4.21). When Stremio Service brings a newer one everywhere, this can go |
| `src/fork/` | Name, folder, app id, repository, the notice in Settings, the streaming server without a tray icon, the pause when closing to the tray, the window title and the protection against themes that cover the settings |
| `assets/card/` | Badges of the Discord card, made by `assets/fork/make_badges.py`. Discord loads them from the `main` branch: do not rename or move them |
| `scripts/rebrand.js` | Swaps the visible name in `dist/` after compiling, so the texts in `src/` stay as in the original |
| `src/core/DiscordPresence.ts`, `src/preload/ui/discordTracker.ts` | Replaced: same names and calls, now thin adapters to `src/discord-card/` |
| `.github/README.md`, `README.pt-BR.md` | The first one is the page of the project on GitHub |
| `CHANGES.md` | Changes of this fork |
| `LICENSE`, `licenses/` | GPL-3.0 of this fork, and the MIT license of Stremio Enhanced (its `LICENSE.md`), which has to stay with its code, unchanged |
| `.github/` | Community pages and issue forms are this fork's own |

Small edits (a few lines each): `main.ts`, `preload/index.ts`, `constants/index.ts`, `core/Properties.ts`, `core/UpdateManager.ts`, `controllers/updateController.ts`, `settings/generalSettings.ts`, `settings/settingsBuilder.ts`, `testBridgePreload.ts`, `utils/StremioService.ts`, `copyComponents.js`, `package.json`, `version` and the icons.

The Discord card talks to the rest of the app through `setupDiscordCard()` (main process) and `DiscordPresence` / `discordTracker` (page).

## Bringing in updates

```
git remote add upstream https://github.com/REVENGE977/stremio-enhanced.git   # once
git fetch upstream
git merge upstream/main
```

In a conflict:
- `DiscordPresence.ts`, `discordTracker.ts`, icons, `version`: keep ours (`git checkout --ours <file>`), then check whether the original fixed something worth porting.
- `LICENSE.md`, and the files of `.github/`: ours were moved or rewritten; do not bring theirs back. If the text of their license changes, copy it to `licenses/`.
- Files of the original that this project does not have, because they are about its own page, releases or Flatpak. If a merge brings them back, remove them again:
  ```
  git rm -r --ignore-unmatch README.md changelog.md todo.md examples flatpak build/stremio-enhanced.desktop .github/workflows/build.yml .github/FUNDING.yml tests/unit/build-workflow.test.js scripts/build-flatpak.sh scripts/lint-flatpak.sh scripts/prepare-flathub-pr.js
  ```
  In `images/`, only the icons are ours. `tests/unit/fork.test.js` fails if any of these is left.
- `package.json`: keep our name, version, license, app id and repository, and take their dependencies. Then run `npm install --package-lock-only`.

Afterwards: `npm run setup && npm run dist && npm test && npm run test:e2e:card`.

## Working on it

- `npm run state`: where the project stands (version, releases, what is new in Stremio Enhanced, last runs, what is waiting). Asked at the moment, so it does not go out of date.
- `npm run check`, before a push: compiles, runs the unit tests and looks at what goes with the change. It keeps each full output, ends with the real result, and lists what it did **not** see. *READ IT* means a test that only runs on another system tries something that changed.
- `npm run runs`, after a push: follows GitHub and gives the reason of a failure as soon as it is there. It cancels nothing; `--to-the-end` waits for the rest, which may show more to fix in the same go.
- [`PENDING.md`](PENDING.md): what is waiting for someone or for a date. Take a line out when it is done. Decisions that last go here in `FORK.md`; what changed, in `CHANGES.md`.

`scripts/dev/` has these three. For workflows it uses actionlint and ShellCheck, and for PowerShell its own parser, at the exact versions of `tools.json`, kept outside the project. That says that they are written correctly, not that they work: PowerShell also runs on Linux, so a piece that does not need Windows can be tried with `~/.cache/voids-abyss-cinema-tools/pwsh-*/pwsh`. The installer, Defender and three unit tests need the real Windows of *Windows build*.

## Releases

0. `npm run state`. If Stremio Enhanced has something new, decide first whether it comes in now: not everything has to, but a security fix found at the end means preparing the version twice.
1. Update `version`, `package.json` and `package-lock.json` (same number), and give that number to the section *Next version* of `CHANGES.md`. Push to `main` and wait for **Windows build** and **Interface tests** to pass.
2. In *Actions → Release → Run workflow*, leave everything empty. It takes the newest build and creates a **draft** release with exactly those files and `SHA256SUMS.txt`, but only if:
    - the build and the interface tests of the same commit are finished and passed, each part and each test found by its name (missing, cancelled or skipped is a no), and the app did not change since;
    - no test saw the app do something wrong and passed when repeated. Find out why first; if it is not a defect, say so in *explained*, and it stays written in the run. Slowness (something did not come in time) is only mentioned;
    - Microsoft Defender and ClamAV both find a harmless test file, and nothing in ours;
    - the installer is there and is the one that both scanned, with the same number of files inside.
3. Test the draft on a real PC.
4. Review the draft in *Releases* and press *Publish*. Installed copies are offered the update from then on.
5. winget: in *Actions → winget package*, give the version. It installs, opens and removes the app with winget and leaves the three files of [microsoft/winget-pkgs](https://github.com/microsoft/winget-pkgs) in the run (`node scripts/winget.js X.Y.Z out` writes the same).

*Rehearsal* does all of it with a version that may be out already, and deletes its draft at the end. The rules are in `scripts/release-check.js`, with tests.

A push that only changes texts or pictures of the project's page does not run the workflows (`paths-ignore`; a test checks that nothing in the app reads them), and a newer push cancels the older one that is still running. Neither touches Release, the scan, winget, the weekly check or what is started by hand, and Release only takes builds that have finished.

There is only the installer. Up to 0.5.2 there was also a portable file, which hardly anyone used. The code of Stremio Enhanced for it (`updateInstall.ts`, `UpdateManager.ts` and their tests) stays, so that its updates keep merging.

Keep the release title as `vX.Y.Z`: the app reads the version from it.

## What runs at the same time

| Workflow | Parts, each on a machine of its own |
| --- | --- |
| Windows build | `tests` (unit, card, window, downloads, self-test) and `installer` (subtitles with the mpv we ship, the installer, installing and running it) |
| Interface tests | `web` (Stremio Web, built once and kept in the cache), then `interface 1` to `4`. `services` and `report` belong to the weekly check: on a push they show as *Skipped*, and `report` also when the week had nothing to tell |
| Release | `check`, then Defender and ClamAV together, each unpacking the installer by itself, then `draft` |

GitHub also calls a run with skipped parts a success, so `PARTS` in `scripts/release-check.js` lists the parts and tests that a version needs. **A new test or part goes in the workflow and there**: a unit test compares both, and refuses an `if` or `continue-on-error` in a needed part. The parts pass nothing to each other except the cache of Stremio Web, whose key is its commit; each writes records and pictures under its own name. The installer that is released is the one of the `installer` part.

Measured on 2026-12-31, the old and the new way side by side with the same code of the app. Median (fastest to slowest), from the push to the end:

| | One after the other | At the same time | |
| --- | --- | --- | --- |
| Windows build | 7 min 27 s (428 to 485 s, 4 runs) | 5 min 29 s (308 to 349 s, 5 runs) | -26% |
| Interface tests | 6 min 19 s (351 to 412 s, 4 runs) | 3 min 27 s (191 to 227 s, 4 runs) | -45% |
| Interface tests, no cache | 7 min 11 s (424 to 521 s, 3 runs) | 4 min 31 s (228 to 318 s, 3 runs) | -37% |
| Release | 4 min 42 s (238 to 340 s, last 7) | 3 min 20 s (1 rehearsal) | about -29% |

Those runs together use 34% more machine time (18 min instead of 14), which is free in a public repository. A fifth run of the new way was left out: Ubuntu's server left one machine waiting for 13 minutes. Three machines meet that more often than one, so that step now tries again and gives up after 5 minutes. Dividing more would gain little: installing and compiling already is about a third of each part.

### Actions fixed by commit

Each `uses:` has the commit of the action, with its version in a comment, so that nobody can change what runs here by moving a tag. The weekly check says when there is a newer version, or when a tag now points to something else; `node scripts/pinned-actions.js` says it at once. To update: read what changed, prefer a version that has been out for a week (unless it fixes a security problem), change commit and comment in every workflow, and run a rehearsal.

## Installing the dependencies

`npm run setup` is what the workflows use. A plain `npm ci` works too, but npm prepares a package that comes from git (`electron-libmpv`) by installing its own dependencies apart, outside `package-lock.json`, with another Electron, and compiles it twice for nothing. So `setup` runs no install script at all, and then only the two steps the app needs: the files of `@kmamal/sdl` and `electron-libmpv` for our Electron, with the `@electron/rebuild` of `package-lock.json`. If a new dependency has an install script (`hasInstallScript` in the lock file), decide whether to add it there; `tests/unit/fork.test.js` checks that the compiled parts exist.

## Pinned binaries

`scripts/pinned-binaries.json` fixes the libmpv and ANGLE of the Windows version by content (SHA-256). To update them, change the addresses and hashes, test the player, set `fallback` to a release of ours that already has the new files as soon as there is one, and update `licenses/THIRD-PARTY.txt`: the commits of mpv and of FFmpeg are written inside the dll (`strings libmpv-2.dll | grep -oE "N-[0-9]+-g[0-9a-f]+"`), and the GPL asks for the source of that exact build. The author of the mpv builds deletes them after some weeks; that is what `fallback` is for, so do not delete that release.

## Dependency overrides

`overrides` in `package.json` replaces versions with known vulnerabilities. Keep them when taking their `package.json`, and drop each one when the packages ask for a fixed version themselves. Check with `npm audit`.

- `tar`, `node-gyp`, `minimatch`, `semver`: fixed versions of tools that only run while installing or building.
- `@kmamal/sdl` uses `tar` in its install script and does not work with the fixed version (8.x). It gets `vendor/sdl-tar` instead, a few lines that unpack its release with the system's `tar`. Drop it when `@kmamal/sdl` supports `tar` 8. `npm ls` calls it "invalid"; that is only about how the path is written.
- `build.files` leaves both out of the app, which never uses them, and also the development files and `resources/`, whose libmpv is added by `extraResources`. Up to 0.2.0 the app carried `tar` 7.5.24 without using it.

## Own themes

`src/themes`: `palettes.ts` makes every theme from one recipe (hue + dark or light), `apply.ts` puts it on the page, `panel.ts` is the picker. The original's files only have small hooks: `applyTheme.ts`, `initialization.ts`, `settingsInjector.ts`, `generalSettings.ts`. `scripts/rebrand.js` also turns the fixed white of the settings pages into a variable, on `dist`.

- `tests/unit/themes.test.js` measures the contrast of all of them.
- `npm run test:e2e:themes` opens each one on the real Stremio interface, from a local build of [stremio-web](https://github.com/Stremio/stremio-web).
- Stremio has its own themes and a floating menu for its supporters. They are paid features: we do not copy, enable or imitate them.

- A theme from a color of the person is the same recipe with its hue and strength in the name (`void:own-<hue>-<strength>-<mode>`), so a backup needs nothing else. The tests try the whole circle.

## Your year and new episodes (`src/recap`, `src/episodes`)

- Stremio keeps the total time of each title, without dates. `stats.ts` writes the totals down when a year starts, and the year is the difference. Without that (the year in which the app was installed) the number is approximate and the screen says so.
- New episodes come from Stremio's own list (`notifications` in its core). It is only asked for again from the tray; Stremio itself limits how often. `news.ts` decides what was not told yet.
- `npm run test:e2e:year` tries both on the real interface.

## Accessibility

`npm run test:e2e:accessibility` checks our screens with axe, in a dark and in a light theme, and looks for anything that only works with the mouse. `createOptionRow` gives each control the name and description of its row: use it for new options.

## Interface tests and the weekly check

`fork-interface.yml` runs the interface tests on every push, with the Stremio Web of `STREMIO_WEB`. Every Monday it also uses the newest one and runs `scripts/watch.js`, which asks TheIntroDB, AniSkip, Kitsu, Cinemeta and Metahub with the app's own code, looks for new commits in the original and for vulnerable dependencies. What it finds goes to an issue called "Weekly check", and so does a part of it that failed or did not run.

A test that fails gets a second try (`scripts/retry.js`), because the machines are slow at times. When it passes only then, the run stays green but shows a warning with the reason. Read it: the defect of Discover in 0.5.1 had shown itself like that.

`npm run photos` takes again the pictures of our own screens for the README. `npm run measure` says how long the app takes to open and what it uses.

## Self-test (`src/self-test`)

Starting the app with `--self-test` opens, in place of Stremio, a window that plays videos of our own with the real player and writes a report. It is for development, off by default, and stays out of Settings and of what users see. Its [README](src/self-test/README.md) has the design, how to use it, its safety limits and what each result means. Read it before changing anything there.

`tests/e2e/self-test.js` runs it as a person does and then with defects put in on purpose (wrong colors, wrong frame, frozen window, lost frames, another video...), which it has to notice. After changing a check, a limit or a video, raise `DIAGNOSIS` in `types.ts`.

## Languages (`src/i18n`)

The original writes its interface in English inside each file. Instead of editing them all, `translate.ts` knows each text by its English version and `page.ts` replaces it as it appears, before it is painted. A text the original changes or adds shows in English until it is added to `settings.ts` or `player.ts`.

- `npm run test:e2e:language` opens every settings page in Portuguese and lists what is still in English: run it after each merge.
- The Install button of the marketplace is recognized by its English `title`, so that one is not translated.

What the app adds follows the language of Stremio's interface (`forkLang`); only the Discord card has an option of its own.

## What the page can do (`src/fork`)

Plugins run in Stremio's page, and the app gives that page a player, downloads and settings. So:

- `checkDownload.ts`: the installer of Stremio Service is compared with the checksum GitHub publishes.
- `pluginNotice.ts`: the notice about plugins in Settings.

Anything new offered to the page has to be checked in the main process: nothing the page sends is trusted.

## Menus of Settings (`src/fork/menus.ts`)

One entry for each subject. Our options for the player, the streaming server and Discord are shown on Stremio's page about it (`MERGED`), below its own, and our group comes first in the menu. An option of Stremio that does nothing here, or that ours replaces, is hidden (`replacedRows`), except when the person had already changed it there. Stremio's elements are never moved or removed, only hidden with CSS. `profileMenu.ts` adds shortcuts to the menu of the account picture. `npm run test:e2e:menus` checks it all: run it after each merge.

## Subtitles and pause (`src/subtitles`)

Stremio only sends mpv the color of the background; `box.ts` turns the box on, which mpv needs since 0.38. `fonts.ts` lists the fonts that come with the app, in `assets/fonts`. `npm run test:e2e:subtitles` draws subtitles with the real mpv and measures the picture, also on every Windows build; `test:e2e:minimize` plays in Stremio's player and minimizes it.

## Title details (`src/details`)

TMDB is only asked with the person's own key, never one of ours: the key would be public here. Its notice and logo in Settings > Integrations are a condition of its API. `npm run test:e2e:details` uses a made-up TMDB.

## Sources by quality (`src/sources`)

- `read.ts` reads the name and the description that the addons write (quality, HDR, seeds, size, site, audio): nothing else has it. `tests/unit/sources.test.js` has real examples; add the text of an addon there before changing it.
- `apply.ts` keeps the rows of Stremio, in their place in the page, and orders them with CSS (`order`, and `display: contents` on the groups by addon). It adds, always at the end of its parent, the buttons and what is read from each source. Rows are used again by React for other sources: the text is compared before trusting what was read.
- It is not the filter of Stremio's supporters (their own words to include and exclude, saved in the account): nothing is filtered out, and that feature is not touched.
- `npm run test:e2e:sources`.

## Requests of the page (`src/utils/webRequestHook.ts`)

Electron keeps one `onBeforeRequest` per session, so all that looks at a request goes through this file of the original: local files (only the folder of the themes), subtitles, and our `src/fork/playDownloaded.ts` with the HTML5 player. A second `onBeforeRequest` anywhere would turn the first off without a word.

## The transparent window (`src/fork/windowSnap.ts`, `windowDrag.ts`)

Electron makes a transparent window without the frame that Windows needs to snap it (`thickFrame` is ignored there), so the app does it: the geometry is in the first file, the window and the preview in the second. The title bar (`src/preload/ui/titleBar.ts`) is one for the whole app, next to Stremio's `#app`: the original puts one inside of each page, and the player opened by a click on a source got none. `npm run test:e2e:title-bar` goes through the pages and clicks what a person would. `npm run test:e2e:window` moves the real pointer on Windows.

## Menus of the player (`src/player-menu`)

- `page.ts` adds our options to Stremio's menus for subtitles, audio and "...". The same options are in Settings > Player; here only the ones that change from video to video.
- `subtitleStyle.ts` changes Stremio's own setting and also tells the player on the screen, which only reads the setting when a subtitle is chosen. One change at a time: each one writes all the settings.
- `download.ts` shows the download of the video that is playing. The rest of the downloads (queue, page in Settings, menus of the sources, marks) is the original's: `src/controllers/downloads`, `src/preload/ui/downloads`. Its observer has to skip `.void-dl` and `.void-pm`, or it answers to our own changes without end.
- The texts of the downloads are in `src/i18n/downloads.ts`.

## Layout (`src/look`)

Wide covers, details under the covers, top menu, subtitle styles and the welcome. Written from scratch: some community plugins do similar things, but none of their code is here. Rules:

- Nothing is added to or moved in Stremio's page. Only attributes and one stylesheet, so React keeps its elements and turning an option off undoes it.
- To show the welcome again to everyone, when there is a new choice, raise `WELCOME_VERSION` in `settings.ts`.
- `npm run test:e2e:look` checks it on the real interface (needs the same local build as the themes).
