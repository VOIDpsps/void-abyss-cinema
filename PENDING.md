# Waiting

What cannot be asked to the repository. Short on purpose: take a line out when it is done.

- **winget, this app:** [winget-pkgs#521532](https://github.com/microsoft/winget-pkgs/pull/521532) is for 0.5.1. Do not change it while it is being tested: that starts it again. Once approved, add `winget install VOIDpsps.VoidsAbyssCinema` to the README and send the newest version.
- **winget, StremioRPC:** [winget-pkgs#520264](https://github.com/microsoft/winget-pkgs/pull/520264) passed its tests and waits for a moderator.
- **Code signing:** SignPath said no on 2026-12-29 because the project was new. Ask again when it has more users.
- **Unit tests:** one run in ten failed on 2026-12-30 and its output was not kept. A build that stops halfway makes the test of the tray fail (the name of the app comes last), which may be all it was; `npm run check` keeps the output now.
- **Two drafts are waiting for the maintainer:** 0.7.0 (d84fa7a) goes first, because it closes the reading of local files by plugins, then 0.8.0 (sources by quality), after he tries it with his own addons. Only Torrentio's texts were seen for real; ask for a picture of any source that lands in the wrong button.
- **Self-test:** *Complete* approved on the maintainer's PC (RX 9070 XT, 2026-12-31, e1546d0): 24 of 24, decoder on the card. The limits for lost frames (0.5% and 2%) still have to be seen on a slower PC. Next: the advanced part (HDR, shaders, interpolation, subtitles, full screen, picture-in-picture, several screens, long playback, processor and memory).
- **Stremio Enhanced:** told them about the black screen after the player leaves the graphics card ([#168](https://github.com/REVENGE977/stremio-enhanced/issues/168)). If they fix it their way, look at whether `src/fork/pictureAfterFallback.ts` is still needed. Their title bar goes missing in the player too (transparent window, seen in the code of 1.5.0-preview.2): the maintainer chose not to tell them.
- **Not tried with the real thing:** HDR playback, the notification of a new episode, smooth motion from the menu of the player (needs a video card).
