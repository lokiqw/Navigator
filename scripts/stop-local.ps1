#requires -Version 5.1
# Остановка локальной версии T-Via.
$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $PSScriptRoot
$localDir = Join-Path $repo '.local'
$settingsPath = Join-Path $localDir 'settings.ps1'
if (Test-Path $settingsPath) { . $settingsPath }

foreach ($name in @('web', 'api', 'ai')) {
  $pidFile = Join-Path $localDir "$name.pid"
  if (-not (Test-Path $pidFile)) { continue }
  $processId = 0
  if (-not [int]::TryParse((Get-Content $pidFile -Raw).Trim(), [ref]$processId)) {
    Remove-Item $pidFile -Force
    continue
  }
  $process = Get-Process -Id $processId -ErrorAction SilentlyContinue
  if ($process) {
    Write-Host "Останавливаю $name (PID $processId)…"
    taskkill /PID $processId /T /F | Out-Null
  }
  Remove-Item $pidFile -Force
}

$pgBin = $script:PgBin
if (-not $pgBin) {
  $pgBin = Get-ChildItem 'C:\Program Files\PostgreSQL' -Directory -ErrorAction SilentlyContinue |
    Sort-Object Name -Descending |
    ForEach-Object { Join-Path $_.FullName 'bin' } |
    Where-Object { Test-Path (Join-Path $_ 'pg_ctl.exe') } |
    Select-Object -First 1
}
$pgData = Join-Path $repo '.pgdata'
if ($pgBin -and (Test-Path (Join-Path $pgData 'PG_VERSION'))) {
  & (Join-Path $pgBin 'pg_ctl.exe') -D $pgData status *> $null
  if ($LASTEXITCODE -eq 0) {
    Write-Host 'Останавливаю PostgreSQL…'
    & (Join-Path $pgBin 'pg_ctl.exe') -D $pgData -m fast -w stop | Out-Null
  }
}

Write-Host 'T-Via остановлена.' -ForegroundColor Green
