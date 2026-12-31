# Self-test

Plays short videos of our own with the app's real player and says what worked, with numbers. It is for whoever
develops or helps with the app, not for watching something: nobody finds it by accident, and it is off in every
installation. The packaged app and the one from the sources have the same code, so what is tested is what is released.

## Use

| | |
| --- | --- |
| **Open** | Close the app (in the tray too). Then start it with `--self-test`: `Win + R`, and `"%LOCALAPPDATA%\Programs\The Voids Abyss Cinema\The Voids Abyss Cinema.exe" --self-test`. From the sources: `npm run dist && npx electron . --self-test` |
| **Run** | Nothing starts by itself. **Quick** (two videos, once), **Complete** (all, three rounds) or one video |
| **Stop** | **Stop**, `Esc` or closing the window. What was done stays in the report, as *interrupted* |
| **Turn off** | Close it. Without `--self-test` the next start is the normal app |
| **Reports** | `%APPDATA%\voids-abyss-cinema\self-test\reports`: a `.json` for programs and a `.md` to read |
| **Check one** | `node scripts/self-test-report.js report.json` says whether it is proof for the commit of this folder |

Leave the window in front while it runs, with nothing heavy open. Maximize it first to test at the size of the screen.

## How it is built

`--self-test` is a different start of the same program. `src/main.ts` asks for the lock of a single app as always, and then
`src/self-test/main.ts` opens one window with a page of ours **instead of** Stremio.

```
--self-test ──> main.ts ──> self-test/main.ts ──> window with self-test/page.html
                                  │                        │ start / stop
                                  ├── run.ts  <────────────┘
                                  │     plays each video with the real player (mpvPlayerController)
                                  │     and draws with the real page side (mpvShellBridge)
                                  ├── judge.ts    numbers -> state (no Electron: tested by itself)
                                  ├── picture.ts  reads the pattern of a picture (same)
                                  └── report.ts   writes, cleans, removes what is personal (same)
```

What it uses of the app is what a film uses: libmpv as we ship it, the choice of decoder, the passing of each frame from
the graphics card to the page, and the drawing. What it leaves out is Stremio's page, the streaming server and the network,
so a problem there is not seen here.

**The videos** (`assets/self-test`, 3.4 MB) are ours, made by `scripts/dev/self-test-media.js`, with no material of
others. Each frame carries its own number as black and white squares, and eight squares of known colors. So "it plays" is not
the word of a setting: the picture says which frame it is and whether the colors arrived. `media.json` has what to expect of
each and its SHA-256, checked before use.

## Safety

| Risk | What stops it |
| --- | --- |
| A page, plugin, addon or link starts it | Only an exact argument at the start of the program does. There is no option, message, address or variable for it. A start with a `stremio:` link never opens it, and neither does a second start with the app open. In the normal app none of its messages are registered |
| Something else runs inside it | Stremio, plugins, themes, addons, the streaming server, Discord, downloads, updates and the tray are not loaded. The page is a file of ours, without Node, that cannot go to another address or open windows, and only its messages are accepted |
| It is used to run commands or open files | The page can say *start* with one of the known names, *stop* and *open the folder of the reports*. What the player normally listens to from Stremio's page (files, options, commands) is taken off, and only the drawing of frames stays. No text from the page becomes a path, a command or an mpv option |
| Something leaves the PC | Every request of the page that is not its own file is refused, no address of the network is resolved for anything that Chromium does by itself, and mpv only gets files of the app. There is no telemetry and nothing is sent |
| It changes settings or data | It uses a profile of its own, `self-test/profile`, always empty at the start. The real one is only asked whether hardware acceleration is on |
| It stays running | One window, no service, port, schedule or start with the system. It has a time limit, and closing the window ends the program |
| The report says too much | It has a fixed list of fields. No names of person or PC, paths, addresses, serial numbers or history. A test looks for them |
| It fills the disk | The newest 20 reports, 5 MB at most. Only files with the name of a report are erased |

It asks for no administrator rights and no new permission. A hidden option is not a safety barrier: the barrier is that what
could abuse it is not there.

## What each result means

| State | When |
| --- | --- |
| `approved` | Measured, whole, and inside the limit |
| `failed` | Measured, and outside it |
| `inconclusive` | Measured, but it does not decide: between the limits, rounds that disagree, or a machine without a graphics card, however good the numbers |
| `interrupted` | Stopped before the end |
| `ignored` | Left out on purpose, with the reason |
| `not_supported` | This PC does not have it, by two independent sources |

A state that is missing counts as `interrupted`. The whole is `approved` only when everything that ran is, and at least one
video had its picture, window and smoothness approved. The report is written as `interrupted` at the start and replaced at the
end, so a crash leaves no good report.

| Result | Kind | How | Approved | Failed |
| --- | --- | --- | --- | --- |
| `plays` | objective | Codec, size, rate and color depth that mpv found, against `media.json` | All equal | Any different, or no frame in 15 s |
| `decoder` | objective | The decoder in use (`hwdec-current`), against what the browser engine says that the card can decode | Card in use | The card can and the processor does it |
| `picture` | objective | After going to a given frame, its number and colors in mpv's own picture | Right number, colors within 8 of 255 | Another number, or more than 16 |
| `window` | objective | The same, in what the window shows | Same | Same |
| `smooth` | objective | Frames that mpv dropped or that did not reach the page, in 5 s, after 1.5 s to settle | Up to 0.5% | Above 2%, or the player gave up on the card |
| `sync` | approximate | Distance between sound and picture that mpv calculates | Median up to 45 ms | Above 90 ms, or no sound where the browser engine sees a device |

Where the limits come from: 45 and 90 ms are the values at which people notice and stop accepting a sound that comes early
(ITU-R BT.1359, the stricter side). 8 of 255 leaves room for the conversion of colors and the rounding of 8 bits, and is
under what separates two of our squares; 16 is twice that. 0.5% is one frame in 5 s at 60 per second, which a busy moment of
Windows can cost; 2% is six. These two pairs are a first choice: they are to be compared with real reports, and changing
them raises the version of the diagnosis, because old and new reports stop being comparable.

In *Complete*, an objective error of content (`plays`, `picture`, `window`) in any round fails. The others need the
majority of the three rounds; if they disagree, it is `inconclusive`.

Measured without a graphics card (GitHub's Linux and Windows, and a development machine): the colors were off by 1.1 to 3 of 255 in the
four videos. Speed says nothing there, and the state is `inconclusive`.

**What it does not see:** the screen itself (a dropped refresh, HDR brightness, the calibration), the delay of the speakers,
and whether movement looks good to a person. Those need eyes, ears or an instrument, and no state here speaks for them. The videos have the size and rate of a film but
much less data per second, so a card or a disk that only fails with heavy files is not found. `sync` is mpv's own account:
if mpv is wrong about it, so is the report.
An approved report is about that PC, that artifact and that day. It says nothing about another card, Linux or macOS.

## When a report is proof

`scripts/self-test-report.js` says yes only when the report has a known format and version of the diagnosis, is complete and
approved, is of the packaged app, and its commit is the one asked about. With `--asar <sha256>` it also compares the
program file, whose hash the *Windows build* prints. It never replaces the official tests, and its absence blocks nothing: a change
that needs a real graphics card says so in the change itself.

## Order of work

1. **Basic (here):** start and stop, environment, H.264, HEVC, VP9 and AV1, decoder, picture up to the window, drops, sync, reports.
2. **Advanced:** HDR and SDR, tone mapping, shaders, interpolation, subtitles, full screen, PiP, several screens, long playback, processor and memory use.
3. **Linux and macOS:** same code. What changes is only the decoder that is expected.
