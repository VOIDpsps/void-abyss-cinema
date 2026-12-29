# How this fork is organized

The goal is to change as little as possible in the files of Stremio Enhanced, so its updates keep merging.

| Where | What |
|---|---|
| `src/discord-card/` | The Discord card. New code, runs in the main process |
| `src/fork/` | Name, folder, app id, repository and the notice in Settings |
| `scripts/rebrand.js` | Swaps the visible name in `dist/` after compiling, so the texts in `src/` stay as in the original |
| `src/core/DiscordPresence.ts`, `src/preload/ui/discordTracker.ts` | Replaced: same names and calls, now thin adapters to `src/discord-card/` |
| `.github/README.md` | Shown by GitHub instead of the original `README.md`, which is untouched |

Small edits (a few lines each): `main.ts`, `preload/index.ts`, `constants/index.ts`, `core/Properties.ts`, `core/UpdateManager.ts`, `controllers/updateController.ts`, `settings/generalSettings.ts`, `settings/settingsBuilder.ts`, `testBridgePreload.ts`, `copyComponents.js`, `package.json`, `version` and the icons.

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

`void-windows.yml` only builds and tests. The original `build.yml` publishes releases when started by hand; do not run it here before reviewing it, since its Flatpak part still carries the original's identity.
