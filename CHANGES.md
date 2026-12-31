# Changes in The Void's Abyss Cinema

What this fork changes. For Stremio Enhanced itself, see [its changelog](https://github.com/REVENGE977/stremio-enhanced/blob/main/changelog.md).

## 0.8.1

**New**
- **Post-credits scenes:** the page of a movie says whether there is a scene during or after the credits, and the player says it again when they begin, so you know if it is worth staying. It needs the free TMDB key of the title details (Settings > Integrations). TMDB is filled in by people: when it does not have one, the app says "no known scene".
- **Marks on the bar of the player**, in the color of the theme: the opening and the recap of an episode, and the credits of a movie. The scene after the credits also gets one when the database tells it apart. They are next to the chapters of the file, which stay as they were, and the preview over the bar says what each one is. The times come from the community of TheIntroDB, so not every title has them.
- **At what time it ends**, under the length of the video. A click changes the length to what is left; the bar always keeps its size. Settings > Player has 12 or 24 hours.
- **Audio delay** in the audio menu of the player, for a TV or headphones that lag behind the picture. Stremio keeps one for each output.

**Better**
- **Sources by quality:** everything starts closed. Only a series opens by itself the quality you opened last in it, for the next episodes; closing it undoes that. In a long list, the button of the open quality stays at the top, so it can be closed without going all the way back. It goes back to its place when you scroll up.
- The languages you chose in Stremio (audio, subtitles or interface, other than English) stand out in the audio of each source, in the color of the theme.
- The seeds, size, site and audio are also understood as Comet, MediaFusion, StremThru, AIOStreams, Debridio, Orion, Peerflix and others write them.
- The "Sync" button of the subtitles has the colors and the place of the other options.
- **Discord card:** with the video paused and the app in the tray or minimized, the card stays as paused. Until now it went away, as if the app was closed.
- **Plugins:** turning one off undoes what it did without a reload, the lists of themes and plugins follow their folders while Settings is open, and plugins can read all their settings and pause or resume downloads. By REVENGE977, in Stremio Enhanced 1.5.0 (preview 3).

**Changed**
- **The Void theme** has no amber and teal any more: its buttons, options and labels are off-white, ash and graphite, each in its own tone. The other themes stay as they were.

**Fixed**
- **A green line at the bottom of the video**, with some formats (HEVC, AV1) decoded by the graphics card on Windows. The picture now stops 4 lines before, where the card has nothing of its own.
- **Going to another moment with the video paused** could leave the old picture in the window, on a slow PC or without a graphics card. The last picture always arrives now.
- **Microphone, camera and location:** a page or a plugin that asked for them got them without a question. The app does not use any of these, so now it refuses, and the same goes for USB, serial and MIDI devices.
- **Backup of the settings:** it now has the quality of each series, 12 or 24 hours, and what the length shows.
- The time that Stremio shows over the bar covered the name of the chapter in the preview.
- The picture that is lost when the graphics card stops is now kept by the player itself, with the fix of Stremio Enhanced, in place of ours.

## 0.8.0

**New**
- **Sources by quality:** on the page of a movie or episode, one button for each quality that there is (4K, 1440p, 1080p, 720p...), with how many sources it has. It opens the list of that quality, always with the most people sharing (seeds) first and nobody at the end. The app opens by itself the quality of the source you used last, or the last one you opened.
- Each source shows in one line the HDR (HDR, HDR10+ or Dolby Vision), the seeds, the size and the site it comes from, and under it the languages of the audio, when the addon tells them. Recordings made in a cinema have a button of their own, even when they say 1080p.
- To go back to the list of Stremio: Settings > Themes > Sources by quality.

**For who helps with the app**
- The self-test said "failed" on a slow PC, when a frame from before the request arrived late. Now it waits for the right one, up to 5 seconds.

## 0.7.0

**New**
- With the app in the tray, Windows tells you when a download finishes or fails. Clicking it opens the page of the downloads.
- With the HTML5 player, a downloaded video also plays from the file on your PC, and not from the internet.
- **Picture-in-picture:** a button in the player leaves the video in a small window over the others. It comes from Stremio Enhanced 1.5.0 (still a preview) and works with both players.

**Safety**
- Plugins can no longer read the files of your computer. Themes still use pictures and fonts that are in the folder of the themes; one that keeps them somewhere else has to move them there. By REVENGE977, in Stremio Enhanced.
- The app only plays or deletes a prepared episode that is in its own folder.

**Fixed**
- **Transparent window:** in the player the title bar was only an empty strip, without the buttons to minimize, maximize and close. Now it is one bar for the whole app, and stays on every page.
- When the graphics card stops receiving the picture in the middle of a video, the player goes on with the processor. Until now only the sound went on, over a black screen, until another video was opened.
- Cancelling a download, or deleting a finished one, left its folder empty on the disk. Now the folder goes too, unless something else is in it.
- A download that was going when the app was closed waits for the connection the next time, instead of failing when the PC is still offline or the streaming server is still starting.
- Asking to download the next episode while the app was already preparing it answered "Already downloading", and leaving the player stopped it. Now it becomes a normal download and keeps what it already had.
- When a source cannot go on from where a download was, the page of the downloads says that it started again.
- The notice of the transparent window only says that it changed when the change was really saved.
- A link of the page that opened outside the app stopped the video that was playing.
- On Linux, the app no longer asks Google for a spelling dictionary that it does not use.

**For who helps with the app**
- A self-test, with `--self-test`: it plays short videos of ours with the real player and writes a report on the PC. It is off, asks for nothing and does not appear in the app. How it works is in [its page](src/self-test/README.md).

## 0.6.0

**New**
- **Downloads:** choose "Download to folder" in the menu of the player (the three dots) or with a right click on a source. In the player you see how far it is, and you can pause or cancel it without leaving the video. Settings > Downloads has all of them, with the folder of your choice, and the list of sources shows what is already on your PC. With the MPV player, a downloaded video plays from the disk. A download stopped halfway goes on from where it was, also after the app is closed.
- **More in the menus of the player:** the style, font and bold of the subtitles, the audio mode (night, clearer dialogue), the aspect ratio and smooth motion. They change while the video plays, and all of Stremio's subtitle options are now in sight without scrolling.
- Downloads are in the menu of your account picture too, and in the 7 languages of the app.

**Fixed**
- Stremio's "Download this video" opened a page of its site that led to `127.0.0.1`. Ours takes its place.
- The next episode is no longer prepared after you leave the one before it, so nothing is downloaded for nothing.
- A download stops with a clear reason when the disk has no room for it.
- **Downloads that fail say so:** a video that is not whole is never called finished, a file that changed at the source starts again, and the reasons are in your language. Closing the app no longer turns a download into a failure, and the lists survive the PC turning off during a save.
- **Safety:** what a plugin can ask of the downloads is checked more strictly, and the address of the video no longer goes to the log when it opens in another player.
- The "Sync" button of the subtitles is in your language.
- **Transparent window:** dragging it to a side or corner of the screen, or to the top, snaps or maximizes it as with any other window, showing where it will go. A maximized window can be dragged loose by the title bar. The Win + arrow keys still do not work in this mode, because of Electron.
- **Size of the window:** it can no longer be squeezed into a strip. The transparent one, when it opened maximized, could be pulled by its sides, even over a second screen; and a size that does not fit the screen is put right.
- After changing the transparent window, the app offers to restart by itself. Closing the window only hid it, so the change did not show.
- **Menu over the banner:** with the first page a little scrolled, the buttons and the text of the banner passed under the menu and the search, one on top of the other. The menu now has its background as soon as the page moves.

**Changed**
- **No more portable file:** from this version on there is only the installer, which asks for no administrator and updates itself. If you use the portable file, close the app (also in the tray), install this version and delete the old `.exe`. On the same PC and Windows account your settings, themes and sign-in stay, because both kept them in the same folder. A portable copy does not offer newer versions by itself any more. The files of older versions stay where they are.
- **Player:** short jumps in the video are always noticed by the Discord card, the media controls and plugins. After changing from HTML5 to MPV, Settings no longer say that MPV could not be loaded.
- The lists in the app's notices show their bullets and numbers.

The downloads come from the preview of Stremio Enhanced 1.5.0, by REVENGE977, as do the change in the next episode and the last two lines. The controls inside the player and the translations are ours.

## 0.5.2

- **Details under the covers:** in Discover, the year and rating only showed for titles that were also on the home screen, and after a visit there the lines of the home screen could stop updating. Now every title gets its own.
- **Importing a backup:** Settings show the imported values right away, without opening the page again.

**Safer**
- An `mpv.conf` or an external player is only used after you pick it or say yes in a window of the app that plugins cannot answer. If you already had one, you are asked once.
- What you agreed to is kept by the app itself, out of reach of plugins and backups.

The safety changes and the backup fix come from Stremio Enhanced 1.4.1 and what followed it.

## 0.5.1

**New**
- **Discord card:** it now says "Watching The Void's Abyss Cinema". The title of what you watch stays where it was.
- **Installer:** you choose the folder. It installs for your user only, so neither installing nor updating asks for an administrator. Updates stay in the folder you already have.
- **Folder of the prepared episodes:** in Settings > Player, with the free space of that drive in sight. If the drive is not connected, the app says so and does not fill another one.
- **Folder of the streaming cache:** in Settings > Streaming Server, with the free space in sight and an offer to delete what stayed in the old folder. It works with the Stremio Service of today; when a newer streaming server brings Stremio's own option, that one takes its place, also with a whole drive.
- **Our icon** in the corner of the app, while a video loads and when the interface updates, instead of Stremio's. The sign-in keeps Stremio's logo, because that is whose account it is.
- **Credits in Settings:** who makes this app first, and right below, whose work it starts from. In the 7 languages.

**Safer**
- Whatever folder is asked for, also from the command line or by a package manager, the app is installed in one of its own inside it. The uninstaller deletes the whole folder, so before this, choosing `D:\Games` that way could delete what else was there.
- Only you can choose the folder of the prepared episodes: plugins and backups cannot.

The folder of the prepared episodes, the pages of the installer and the support for Stremio's own cache option come from Stremio Enhanced; the rest is ours.

## 0.5.0

**New**
- **A theme from any color:** in Settings > Themes, pick a color and the app makes a dark and a light theme from it, as readable as the others.
- **Your year:** hours watched, movies and series, favorite genres and what you watched the most, with a picture to copy or save. It is in the menu of the account picture and in Settings > General. The number of 2026 is approximate, and the screen says so; from 2027 on it is exact and includes the other devices of the account.
- **New episodes:** a Windows notification when an episode of a series in your library comes out, also with the app in the tray. Never during a video, and never with the title of the episode. Off by default, in Settings > General.
- **Title details in plain sight:** with a TMDB key, the information of the movie, series or episode moves up to right under its title, so the cast is seen as soon as the page opens. Without a key, or with the option off, the page stays as Stremio made it.

**Faster**
- The window opens first, and the player and the streaming server start together behind it.
- Less work on the page during playback, and the page rests while the app is in the tray.

**Better**
- **Screen readers** say the name, the value and the description of every list and slider in the settings.

**From Stremio Enhanced 1.4.0 and its next version**
- **HDR video** is drawn as HDR again on Windows displays with HDR turned on.
- **Next episode:** choose how much of it to prepare: 30 seconds, 2 minutes, 5 minutes or all of it. If you already used the option, it still prepares the whole episode.
- **Faster torrents:** when the streaming server has Stremio's low limits, the app offers once to raise them. Nothing changes unless you accept.
- A stream reconnects by itself also when the server answers that it is busy or down.
- Electron 45.8.3.

**Fixed**
- **Details under the covers:** a long title made its whole column wider in Discover and in the Library. The year and rating now also show in Search, and no longer under only a few titles of the Library, where Stremio does not keep them.
- The windows of the first start (streaming server and Stremio Service) are in the 7 languages, and stay in front of the app.

## 0.4.2

- **Safer window and downloads:** the window always stays on Stremio, and links to other sites open in the browser. Plugins can only download videos and subtitles, in your downloads folder or in one you chose; for any other folder the app asks first.
- **A notice about plugins** in Settings: they can reach everything in the app, so only install the ones you trust.
- The installer of Stremio Service is checked before it runs, and an external player can no longer be a program on another computer.
- **Skipping intros and recaps:** moved to version 4 of TheIntroDB. The one used until now stops on January 18, 2027, so this update is needed to keep skipping in series.
- **Discord card:** in the menu and in privacy mode it shows the icon of this app instead of Stremio's logo, and the small badges (playing, paused, menu, other device, private) are now drawn in the same style: a dark disc with a ring from amber to teal.
- **Settings with one place for each thing:** the app's pages come first in the menu, and there is a single Player, a single Integrations and a single Streaming Server, each with Stremio's options and the app's together. The Discord card and TMDB are now in Integrations; skipping and the external player are in Player.
- **Repeated options of Stremio are hidden** when they do nothing here or when the app has its own (theme, zoom, external player, pause and quit). One you had already changed there stays in sight.
- **Menu of the account picture:** shortcuts for the themes and to show or hide the Discord card.
- With our themes, all switches in Settings have the same color, and "Add URL" is readable.
- A [privacy policy](PRIVACY.md), also linked in Settings.

## 0.4.1

- **Subtitle background with the embedded player:** it never showed, whatever the color chosen in Stremio or in our styles. Newer versions of mpv need one more option for it.
- **Subtitle fonts:** choosing one that Windows does not have, such as Roboto, changed nothing. Roboto and Open Sans now come with the app, and the list only offers fonts that are there.
- **Minimizing pauses the video, and coming back resumes it.** The option existed in Stremio but was off and hard to find: it now starts on, and is also in Settings > Player of the app. Turning it off keeps it off.
- **One language at a time:** what the app adds follows the language chosen in Stremio (Settings > Interface) instead of the one of Windows, and changes with it at once. The Discord card keeps its own option.
- **Settings > Integrations:** Stremio's Discord option, which did nothing in this app, gives way to ours. It is the same as the one in Settings > General: turning one on or off changes both.
- From Stremio Enhanced: the media controls of Windows show the name of the app instead of "Unknown app".

## 0.4.0

- **Title details**, with a free TMDB key of your own: on the page of a movie or series, the cast with photos, the synopsis in your language and similar titles. The key is typed in Settings > General, checked, and kept encrypted on the PC. Without a key nothing is asked and nothing changes.
- **The whole app in 7 languages:** the settings that come from Stremio Enhanced, the notices, the windows over the video and the tray menu are now translated too.
- **Going back after a recap and an intro skipped in a row** returns to the start of the recap, not of the intro.
- The settings backup now includes the choices of layout.
- From Stremio Enhanced (1.3.3 previews): media keys and the media controls of Windows work with the embedded player; Spotlight uses less CPU and stops when the window is not in use; "Pause when minimized" resumes when the window is back and also works with the HTML5 player; more plugins and the subtitle font work with HTML5.

## 0.3.1

- With our themes, the progress bar over a cover disappeared in the light ones, and the play button was too dark in the dark ones. Both are now white over any picture.

## 0.3.0

- **16 themes of our own**, in Settings > Themes: Void, Pink, Coral, Peach, Butter, Mint, Sky and Lavender, each in a dark and a light version, in soft colors. They come with the app, with no download, and are kept after a restart.
- **A welcome with previews**, on the first start and once after this update: color, covers and menu, each shown on and off.
- **Wide covers** in Continue Watching: a scene of the title with its logo, instead of the poster.
- **Details under the covers:** episode and minutes left in Continue Watching, year and rating in the other rows. Taken from what Stremio already has, with no extra requests.
- **Menu at the top** (off by default): moves the side menu up and leaves the whole width to the titles.
- **Subtitle styles** in Settings > Player: default, cinema yellow, dark box and soft, with a preview.
- All of it can be turned on and off in Settings > Themes, without plugins.
- The settings pages of the app are now readable in a light theme.

## 0.2.2

- **Smaller:** the video engine came twice inside the app. The installer goes from 210 MB to about 165 MB.
- **A theme can no longer lock you out.** The tray menu has "Use the Default Theme", and Modern Glass asks for the plugin it needs (Horizontal Navigation) before it is applied: without it, an invisible bar covered the settings.
- The window has the app's name instead of "Stremio - Freedom to Stream".
- The licenses of mpv, ANGLE and SDL come with the app, in the `licenses` folder.
- The video engine is now a fixed version, the same as in 0.2.1, instead of the latest on the day of the build.

## 0.2.1

- **Skipping intros and recaps automatically is now off by default:** a button shows instead. To turn it on, choose "Skip automatically" in Settings → General.
- **Closing the window to the tray pauses the video.** Before, the sound went on. The Discord card also goes away while the video is paused in the tray.
- Build tools updated to versions without known vulnerabilities. `tar`, which came inside the app without ever being used, is no longer included.

## 0.2.0

- New name: **The Void's Abyss Cinema**.
- **Intros and recaps are skipped automatically**, with a button to go back. Can be changed to a button or turned off in Settings → General. Credits only get the button. Times come from TheIntroDB (series) and AniSkip (anime).
- **Only one tray icon on Windows:** the streaming server of Stremio Service is started without the icon of its own.

## 0.1.0

- **New Discord card:** episode name, "3 of 13", links, buttons, badges, position as text while paused, 7 languages.
- **Privacy:** privacy mode, blocklist and hidden types.
- **Other devices:** what plays on a phone or TV with the same account (off by default).
- Own name, icon, data folder and updates.

Based on Stremio Enhanced 1.3.3-preview.4.
