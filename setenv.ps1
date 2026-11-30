# Run once per PowerShell window:  . .\setenv.ps1
# Puts portable Node + MongoDB (on D:) on PATH and keeps npm/Playwright caches off C:.
$env:Path = "D:\tools\node-v22.12.0-win-x64;D:\tools\mongodb-win32-x86_64-windows-7.0.14\bin;$env:Path"
$env:npm_config_cache = "D:\tools\npm-cache"
$env:PLAYWRIGHT_BROWSERS_PATH = "D:\tools\ms-playwright"
Write-Host "node $(node -v) ready; Playwright browsers -> $env:PLAYWRIGHT_BROWSERS_PATH"
