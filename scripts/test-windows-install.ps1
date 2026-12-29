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

$app.Refresh()
if ($app.MainWindowTitle -notmatch "The Void's Abyss Cinema") { throw "Window title: $($app.MainWindowTitle)" }
if (-not $app.CloseMainWindow()) { throw 'The app has no window.' }
if (-not $app.WaitForExit(20000)) { throw 'The app did not quit.' }
Start-Sleep 2
if (Get-Process stremio-runtime -ErrorAction SilentlyContinue) { throw 'The streaming server was left running.' }
Write-Host 'PASS quitting the app ends the streaming server'

Start-Process $uninstall.FullName -ArgumentList '/S' -Wait
