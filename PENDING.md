# Waiting

What cannot be asked to the repository. Short on purpose: take a line out when it is done.

- **winget, this app:** [winget-pkgs#521532](https://github.com/microsoft/winget-pkgs/pull/521532) is for 0.5.1. Do not change it while it is being tested: that starts it again. Once approved, add `winget install VOIDpsps.VoidsAbyssCinema` to the README and send the newest version.
- **winget, StremioRPC:** [winget-pkgs#520264](https://github.com/microsoft/winget-pkgs/pull/520264) passed its tests and waits for a moderator.
- **Code signing:** SignPath said no on 2026-12-29 because the project was new. Ask again when it has more users.
- **Unit tests:** one run in ten failed on 2026-12-30 and its output was not kept. A build that stops halfway makes the test of the tray fail (the name of the app comes last), which may be all it was; `npm run check` keeps the output now.
- **Sources by quality:** tried by the maintainer with Torrentio. The texts of Comet, MediaFusion, StremThru, AIOStreams, Debridio, Orion and Peerflix come from their own code and from the examples StremThru tests with, not from a real screen. Ask for a picture of any source that lands in the wrong button.
- **Self-test on GitHub's machines:** the two failures that came and went had a cause, found on 2026-12-31. The wrong frame in the window was a real defect of the player (`src/fork/lastFrame.ts`; the case `busy` keeps it); "closed" waited 4 seconds in place of waiting for the video. If one comes back, it is something else.
- **Self-test:** *Complete* approved on the maintainer's PC (RX 9070 XT, 2026-12-31, e1546d0): 24 of 24, decoder on the card. The limits for lost frames (0.5% and 2%) still have to be seen on a slower PC. Next: the advanced part (HDR, shaders, interpolation, subtitles, full screen, picture-in-picture, several screens, long playback, processor and memory).
- **Stremio Enhanced:** they fixed the black screen we told them about ([#168](https://github.com/REVENGE977/stremio-enhanced/issues/168)) in `electron-libmpv` 1.2.10, and 0.8.1 uses their fix. Their title bar goes missing in the player too (transparent window, seen in the code of 1.5.0-preview.2): the maintainer chose not to tell them.
- **Roadmap to 1.0:** in the maintainer's Claude project (0.9 the right source by itself, 0.10 the scene, 0.11 the session, 0.12 local subtitles, 0.13 offline, 1.0 nothing new).
- **Social picture:** `docs/social-preview.png` changed on 2026-12-31; only the maintainer can upload it (repository > Settings > General > Social preview).
- **Green line at the bottom:** gone on the maintainer's PC (RX 9070 XT, 2026-12-31, an HEVC film). Since then each new file starts without the crop of the last one (`src/fork/greenEdge.ts`): GitHub has no card to see it with.
- **Audit before 0.8.1 (2026-12-31):** `npm audit` clean, every package of the lock is the one in the registry, and the page no longer gets the microphone (`src/fork/permissions.ts`). Known and kept from Stremio Enhanced: `webSecurity: false` and `nodeIntegration: true` (with `contextIsolation`), and plugins can do all that the page can.
- **Pictures of the README:** the Void theme changed its colors in 0.8.1. `npm run photos` took ours again; `home.jpg`, `wide-covers.jpg`, `details.jpg`, `year.jpg`, `player-*.jpg` and `pip.jpg` are from a real PC and still have the old ones.
- **Not tried with the real thing:** HDR playback, the notification of a new episode, smooth motion from the menu of the player (needs a video card).
