# SPDX-License-Identifier: GPL-3.0-only
# For CI only: installs the packaged app and the official Stremio Service, and checks that the
# streaming server runs without the service's tray icon and ends with the app.
$ErrorActionPreference = 'Stop'
$work = Join-Path $env:RUNNER_TEMP 'install-test'
New-Item -ItemType Directory -Force $work | Out-Null

# Same place where the app puts it
gh release download --repo Stremio/stremio-service --pattern '*windows.zip' --dir $work
$zip = Get-ChildItem $work -Filter *.zip | Select-Object -First 1
if (-not $zip) { throw 'Stremio Service has no Windows .zip in its latest release.' }
$serviceDir = Join-Path $env:LOCALAPPDATA 'Programs\StremioService'
Expand-Archive $zip.FullName -DestinationPath $serviceDir -Force
Get-ChildItem $serviceDir | Select-Object Name, Length | Out-Host

$setup = Get-ChildItem release-builds -Filter '*Setup*.exe' | Select-Object -First 1
Start-Process $setup.FullName -ArgumentList '/S' -Wait
$uninstall = Get-ChildItem "$env:LOCALAPPDATA\Programs", $env:ProgramFiles -Recurse -Depth 2 -Filter 'Uninstall The Voids Abyss Cinema.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $uninstall) { throw 'The app was not installed.' }
$exe = Join-Path $uninstall.DirectoryName 'The Voids Abyss Cinema.exe'
$link = Get-ChildItem "$env:APPDATA\Microsoft\Windows\Start Menu", "$env:ProgramData\Microsoft\Windows\Start Menu" -Recurse -Filter "The Void's Abyss Cinema.lnk" -ErrorAction SilentlyContinue
if (-not $link) { throw 'No Start menu shortcut.' }
Write-Host "Installed in $($uninstall.DirectoryName)"

# The video engine once, outside app.asar, and the licenses of what comes with the app
$asar = Get-Item (Join-Path $uninstall.DirectoryName 'resources\app.asar')
if ($asar.Length -gt 40MB) { throw "app.asar has $([int]($asar.Length / 1MB)) MB: something that does not belong there went in." }
foreach ($file in 'resources\libmpv\libmpv-2.dll', 'licenses\THIRD-PARTY.txt', 'licenses\GPL-3.0.txt') {
    if (-not (Test-Path (Join-Path $uninstall.DirectoryName $file))) { throw "$file is missing." }
}
Write-Host "PASS setup $([int]($setup.Length / 1MB)) MB, app.asar $([int]($asar.Length / 1MB)) MB"

$data = Join-Path $work 'data'
New-Item -ItemType Directory -Force $data | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'use_stremio_service_for_streaming'), '1')
[IO.File]::WriteAllText((Join-Path $data 'tray-settings.json'), '{"closeToTray":false}')
$log = Join-Path $work 'app.log'
$app = Start-Process $exe -ArgumentList "--user-data-dir=$data" -RedirectStandardOutput $log -PassThru

$answered = $false
foreach ($i in 1..60) {
    Start-Sleep 1
    if ($app.HasExited) { Get-Content $log; throw "The app closed by itself with code $($app.ExitCode)." }
    try { $answered = (Invoke-WebRequest 'http://127.0.0.1:11470/settings' -TimeoutSec 2).StatusCode -eq 200 } catch { }
    if ($answered) { break }
}
Start-Sleep 5
Get-Content $log | Select-Object -First 40
if (-not $answered) { throw 'The streaming server did not answer.' }
if (-not (Get-Process stremio-runtime -ErrorAction SilentlyContinue)) { throw 'stremio-runtime is not running.' }
if (Get-Process stremio-service -ErrorAction SilentlyContinue) { throw 'Stremio Service was opened, with its tray icon.' }
Write-Host 'PASS the streaming server answers, without Stremio Service in the tray'

# src/cache-folder relies on this: the server keeps the cache in any folder it is told, offered or not
$before = Invoke-RestMethod 'http://127.0.0.1:11470/settings'
$offers = @($before.options | Where-Object { $_.id -eq 'cacheRoot' -and $_.supportsDirectory }).Count -gt 0
$folder = Join-Path $work 'My Cache'
New-Item -ItemType Directory -Force $folder | Out-Null
$send = { param($root) Invoke-RestMethod 'http://127.0.0.1:11470/settings' -Method Post -ContentType 'application/json' -Body (@{ cacheRoot = $root } | ConvertTo-Json) | Out-Null }
& $send $folder
foreach ($i in 1..30) { if (Test-Path (Join-Path $folder 'stremio-cache')) { break }; Start-Sleep 1 }
if (-not (Test-Path (Join-Path $folder 'stremio-cache'))) { throw 'The streaming server does not use the chosen cache folder.' }
& $send $before.values.cacheRoot
Write-Host "PASS server $($before.values.serverVersion) uses a chosen cache folder (offers the choice itself: $offers)"

$app.Refresh()
if ($app.MainWindowTitle -notmatch "The Void's Abyss Cinema") { throw "Window title: $($app.MainWindowTitle)" }
if (-not $app.CloseMainWindow()) { throw 'The app has no window.' }
if (-not $app.WaitForExit(20000)) { throw 'The app did not quit.' }
Start-Sleep 2
if (Get-Process stremio-runtime -ErrorAction SilentlyContinue) { throw 'The streaming server was left running.' }
Write-Host 'PASS quitting the app ends the streaming server'

# The self-test, in the installed app: its videos are outside app.asar, and nothing runs without being asked for
$hash = (Get-FileHash $asar.FullName).Hash.ToLower()
$data = Join-Path $work 'self-test data'
New-Item -ItemType Directory -Force $data | Out-Null
$log = Join-Path $work 'self-test.log'
$app = Start-Process $exe -ArgumentList "`"--user-data-dir=$data`"", '--self-test' -RedirectStandardOutput $log -PassThru
foreach ($i in 1..60) { Start-Sleep 1; if ($app.HasExited -or (Select-String 'SelfTest \] Ready' $log -Quiet)) { break } }
Get-Content $log
if ($app.HasExited -or -not (Select-String 'SelfTest \] Ready. Player: (?!not available)' $log -Quiet)) { throw 'The self-test did not open in the installed app.' }
if (Get-Process stremio-runtime, stremio-service -ErrorAction SilentlyContinue) { throw 'The self-test started the streaming server.' }
if (Test-Path (Join-Path $data 'self-test\reports')) { throw 'The self-test ran by itself.' }
$app.Refresh()
if (-not $app.CloseMainWindow() -or -not $app.WaitForExit(20000)) { throw 'The self-test did not close.' }
Write-Host "PASS the self-test opens in the installed app and waits. app.asar sha256 $hash"
"app.asar sha256: ``$hash``" >> $env:GITHUB_STEP_SUMMARY

Start-Process $uninstall.FullName -ArgumentList '/S' -Wait
Start-Sleep 5

# The rest is about folders. The uninstaller deletes the whole install folder, so whatever folder is
# asked for, the app has to go into one of its own and leave everything else alone.
$app = 'The Voids Abyss Cinema'
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\2a5be52b-e70e-58bc-a386-2ecdf83ddee7'
function Get-Folder { Split-Path ((Get-ItemProperty $key).UninstallString -split '"')[1] }
function Remove-App {
    Start-Process (Join-Path (Get-Folder) "Uninstall $app.exe") -ArgumentList '/S' -Wait
    foreach ($i in 1..30) { if (-not (Test-Path $key)) { return }; Start-Sleep 1 }
    throw 'It was not uninstalled.'
}

$mine = Join-Path $work 'My Files'
New-Item -ItemType Directory -Force $mine | Out-Null
Set-Content (Join-Path $mine 'keep.txt') 'mine'
Start-Process $setup.FullName -ArgumentList "/S /D=$mine" -Wait
if ((Get-Folder) -ne (Join-Path $mine $app)) { throw "Installed in $(Get-Folder)" }
Start-Process $setup.FullName -ArgumentList '--updated /S' -Wait
if ((Get-Folder) -ne (Join-Path $mine $app)) { throw "The update moved it to $(Get-Folder)" }
Remove-App
if (-not (Test-Path (Join-Path $mine 'keep.txt'))) { throw 'Uninstalling deleted files that are not ours.' }
Write-Host 'PASS a chosen folder keeps its other files, also after an update'

# From 0.5.0, which used another folder name and had no pages
gh release download v0.5.0 --repo VOIDpsps/void-abyss-cinema --pattern '*Setup*.exe' --dir $work
Start-Process (Get-Item (Join-Path $work '*Setup.0.5.0.exe')).FullName -ArgumentList '/S' -Wait
$before = Get-Folder
Start-Process $setup.FullName -ArgumentList '--updated /S' -Wait
if ((Get-Folder) -ne $before) { throw "The update moved it from $before to $(Get-Folder)" }
if (-not (Test-Path (Join-Path $before "$app.exe"))) { throw 'The update left no app.' }
Write-Host "PASS an update from 0.5.0 stays in $before"

# The pages, as a person sees them, over that same installation
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -Namespace Win -Name Api -MemberDefinition @'
[DllImport("user32.dll")] public static extern IntPtr GetDlgItem(IntPtr window, int id);
[DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr window);
[DllImport("user32.dll")] public static extern bool PostMessage(IntPtr window, uint message, IntPtr a, IntPtr b);
'@
$shots = 'installer-pages'
New-Item -ItemType Directory -Force $shots | Out-Null
$wizard = Start-Process $setup.FullName -PassThru
foreach ($page in 1..12) {
    Start-Sleep 5
    $wizard.Refresh()
    if ($wizard.HasExited) { break }
    $size = [Windows.Forms.Screen]::PrimaryScreen.Bounds
    $image = New-Object Drawing.Bitmap $size.Width, $size.Height
    [Drawing.Graphics]::FromImage($image).CopyFromScreen(0, 0, 0, 0, $image.Size)
    $image.Save((Join-Path (Resolve-Path $shots) "page-$page.png"))
    $next = [Win.Api]::GetDlgItem($wizard.MainWindowHandle, 1) # Next, Install or Finish
    if ($next -ne [IntPtr]::Zero -and [Win.Api]::IsWindowEnabled($next)) {
        [Win.Api]::PostMessage($next, 0x00F5, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null # BM_CLICK
    }
}
if (-not $wizard.HasExited) { throw 'The installer did not finish.' }
if (-not (Test-Path (Join-Path (Get-Folder) "$app.exe"))) { throw 'The pages installed nothing.' }
Write-Host "PASS installed by hand in $(Get-Folder)"
Start-Sleep 5
Get-Process $app -ErrorAction SilentlyContinue | Stop-Process -Force
Remove-App
