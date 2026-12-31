# Waiting

What cannot be asked to the repository. Short on purpose: take a line out when it is done.

- **winget, this app:** [winget-pkgs#521532](https://github.com/microsoft/winget-pkgs/pull/521532) is for 0.5.1. Do not change it while it is being tested: that starts it again. Once approved, add `winget install VOIDpsps.VoidsAbyssCinema` to the README and send the newest version.
- **winget, StremioRPC:** [winget-pkgs#520264](https://github.com/microsoft/winget-pkgs/pull/520264) passed its tests and waits for a moderator.
- **Code signing:** SignPath said no on 2026-12-29 because the project was new. Ask again when it has more users.
- **Unit tests:** one run in ten failed on 2026-12-30 and its output was not kept. A build that stops halfway makes the test of the tray fail (the name of the app comes last), which may be all it was; `npm run check` keeps the output now.
- **Self-test on a real graphics card:** GitHub has none, so decoder, speed and sync were never `approved` for real, and the limits for lost frames (0.5% and 2%) are a first choice. Run *Complete* on the maintainer's PC with the 0.7.0 draft and look at the report before trusting them.
- **For Stremio Enhanced:** the black screen after the player leaves the graphics card is theirs too (`src/fork/pictureAfterFallback.ts`). Offer it only if the maintainer agrees.
- **Not tried with the real thing:** HDR playback, the notification of a new episode, smooth motion from the menu of the player (needs a video card).
