# Waiting

What cannot be asked to the repository. Short on purpose: take a line out when it is done.

- **winget, this app:** [winget-pkgs#521532](https://github.com/microsoft/winget-pkgs/pull/521532) is for 0.5.1. Do not change it while it is being tested: that starts it again. Once approved, add `winget install VOIDpsps.VoidsAbyssCinema` to the README and send the newest version.
- **winget, StremioRPC:** [winget-pkgs#520264](https://github.com/microsoft/winget-pkgs/pull/520264) passed its tests and waits for a moderator.
- **Code signing:** SignPath said no on 2026-12-29 because the project was new. Ask again when it has more users.
- **First version with the new Release workflow:** only rehearsed so far (0.5.2 was out already).
- **Unit tests:** one run in ten failed on 2026-12-30 and its output was not kept. `npm run check` keeps it now; if it happens again, look for the cause.
- **Not tried with the real thing:** HDR playback, and the notification of a new episode.
