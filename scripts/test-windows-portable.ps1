# SPDX-License-Identifier: GPL-3.0-only
# For CI only: opens the portable file as a person would, and checks that it runs from where it unpacks
# itself, with the video engine, and that nothing of it stays behind when the app is closed.
$ErrorActionPreference = 'Stop'
$app = 'The Voids Abyss Cinema'
$version = (Get-Content version -Raw).Trim()
$file = Get-Item "release-builds\$app $version.exe"
$work = Join-Path $env:RUNNER_TEMP 'portable-test'
$data = Join-Path $work 'data'
New-Item -ItemType Directory -Force $data | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'tray-settings.json'), '{"closeToTray":false}')
Get-Process $app -ErrorAction SilentlyContinue | Stop-Process -Force

$portable = Start-Process $file.FullName -ArgumentList "--user-data-dir=$data", '--no-stremio-server' -PassThru
$null = $portable.Handle
$window = $null
foreach ($i in 1..90) {
    Start-Sleep 1
    if ($portable.HasExited) { throw "It closed by itself with code $($portable.ExitCode)." }
    $window = Get-Process $app -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -match "The Void's Abyss Cinema" } | Select-Object -First 1
    if ($window) { break }
}
if (-not $window) { throw 'It opened no window.' }
$folder = Split-Path $window.Path
if ($folder -like "$env:LOCALAPPDATA\Programs*") { throw "That is the installed app: $folder" }
foreach ($part in 'resources\app.asar', 'resources\libmpv\libmpv-2.dll', 'licenses\GPL-3.0.txt') {
    if (-not (Test-Path (Join-Path $folder $part))) { throw "$part is missing." }
}
$inside = (Get-Item $window.Path).VersionInfo.ProductVersion
if (-not "$inside".StartsWith($version)) { throw "It is version $inside, not $version." }
Write-Host "PASS the portable file $version opens, from $folder"

if (-not $window.CloseMainWindow()) { throw 'The window did not take the request to close.' }
if (-not $portable.WaitForExit(60000)) { throw 'It did not quit.' }
if ($portable.ExitCode) { throw "It ended with code $($portable.ExitCode)." }
if (Test-Path $folder) { throw "It left files in $folder" }
Write-Host 'PASS it quits and leaves no files of the app behind'
