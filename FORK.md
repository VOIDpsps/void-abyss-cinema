# How this fork is organized

The goal is to change as little as possible in the files of Stremio Enhanced, so its updates keep merging.

| Where | What |
|---|---|
| `src/discord-card/` | The Discord card. New code, runs in the main process |
| `src/skip/` | Skipping intros and recaps |
| `src/fork/` | Name, folder, app id, repository, the notice in Settings and the streaming server without a tray icon |
| `scripts/rebrand.js` | Swaps the visible name in `dist/` after compiling, so the texts in `src/` stay as in the original |
| `src/core/DiscordPresence.ts`, `src/preload/ui/discordTracker.ts` | Replaced: same names and calls, now thin adapters to `src/discord-card/` |
| `.github/README.md`, `README.pt-BR.md` | GitHub shows the first one instead of the original `README.md`, which is untouched |
| `CHANGES.md` | Changes of this fork; `changelog.md` is the original's |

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
- `package.json`: keep our name, version, license, app id and repository, and take their dependencies. Then run `npm install --package-lock-only`.

Afterwards: `npm ci && npm run dist && npm test && npm run test:e2e:card`.

## Releases

1. Update `version`, `package.json` and `package-lock.json` (same number) and add a section to `CHANGES.md`. Push to `main` and wait for **Windows build** to pass.
2. Test the files of that run on a real PC. *Scan Windows build* checks them for viruses.
3. In *Actions → Release → Run workflow*, give the number of that run (in its address). It creates a **draft** release with exactly those files and `SHA256SUMS.txt`.
4. Review the draft in *Releases* and press *Publish*. Installed copies are offered the update from then on.

Keep the release title as `vX.Y.Z`: the app reads the version from it. The original `build.yml` would publish with the original's Flatpak identity; do not run it here.

## Dependency alerts

GitHub reports `tar` (through `@kmamal/sdl` and `node-gyp`). It only runs while installing dependencies, to unpack the official SDL release, and never in the app. The fixed version (8.x) breaks that installation; take it when `@kmamal/sdl` supports it.
