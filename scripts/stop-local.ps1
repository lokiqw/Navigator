#requires -Version 5.1
# Остановка локальной версии T-Via.
$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $PSScriptRoot
$localDir = Join-Path $repo '.local'
$settingsPath = Join-Path $localDir 'settings.ps1'
if (Test-Path $settingsPath) { . $settingsPath }

function Stop-OnPort([int]$Port) {
  Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique |
    ForEach-Object {
      if ($_ -and $_ -ne $PID) {
        taskkill /PID $_ /T /F 2>&1 | Out-Null
      }
    }
}

foreach ($name in @('web', 'api', 'ai')) {
  $pidFile = Join-Path $localDir "$name.pid"
  if (-not (Test-Path $pidFile)) { continue }
  $processId = 0
  if ([int]::TryParse((Get-Content $pidFile -Raw).Trim(), [ref]$processId)) {
    $process = Get-Process -Id $processId -ErrorAction SilentlyContinue
    if ($process) {
      Write-Host "Останавливаю $name (PID $processId)…"
      taskkill /PID $processId /T /F 2>&1 | Out-Null
    }
  }
  Remove-Item $pidFile -Force
}

# Страховка: гасим всё, что осталось слушать локальные порты.
$ports = @{ 8080 = 'web'; 3000 = 'api'; 8010 = 'ai' }
foreach ($port in $ports.Keys) {
  if (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) {
    Write-Host "Освобождаю порт $port ($($ports[$port]))…"
    Stop-OnPort $port
  }
}

$deadline = (Get-Date).AddSeconds(15)
while ((Get-Date) -lt $deadline) {
  $busy = Get-NetTCPConnection -State Listen -LocalPort 3000,8010,8080 -ErrorAction SilentlyContinue
  if (-not $busy) { break }
  Start-Sleep -Milliseconds 300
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
