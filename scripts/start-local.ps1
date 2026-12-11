#requires -Version 5.1
# Запуск локальной полной версии T-Via: PostgreSQL + AI + API + web.
$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $PSScriptRoot
$localDir = Join-Path $repo '.local'
$logsDir = Join-Path $localDir 'logs'
New-Item -ItemType Directory -Force -Path $localDir, $logsDir | Out-Null

$settingsPath = Join-Path $localDir 'settings.ps1'
if (Test-Path $settingsPath) { . $settingsPath }

function Resolve-PgBin {
  if ($script:PgBin -and (Test-Path (Join-Path $script:PgBin 'pg_ctl.exe'))) {
    return $script:PgBin
  }
  $found = Get-ChildItem 'C:\Program Files\PostgreSQL' -Directory -ErrorAction SilentlyContinue |
    Sort-Object Name -Descending |
    ForEach-Object { Join-Path $_.FullName 'bin' } |
    Where-Object { Test-Path (Join-Path $_ 'pg_ctl.exe') } |
    Select-Object -First 1
  if (-not $found) {
    throw 'PostgreSQL не найден. Установите PostgreSQL или укажите $PgBin в .local\settings.ps1.'
  }
  return $found
}

function Resolve-AiPython {
  if ($script:AiPython -and (Test-Path $script:AiPython)) { return $script:AiPython }
  $candidates = @(
    (Join-Path $repo 'ai-model\.venv\Scripts\python.exe')
  )
  foreach ($candidate in $candidates) {
    if (Test-Path $candidate) { return $candidate }
  }
  $python = Get-Command python -ErrorAction SilentlyContinue
  if ($python) { return $python.Source }
  throw 'Python не найден. Укажите $AiPython в .local\settings.ps1.'
}

function Test-Listening([int]$Port) {
  return [bool](Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue)
}

function Wait-Http([string]$Url, [int]$Seconds) {
  $deadline = (Get-Date).AddSeconds($Seconds)
  while ((Get-Date) -lt $deadline) {
    try {
      $response = Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec 3
      if ($response.StatusCode -eq 200) { return $true }
    } catch {
    }
    Start-Sleep -Milliseconds 700
  }
  return $false
}

function Start-Tracked([string]$Name, [string]$FilePath, [string[]]$Arguments, [string]$WorkDir) {
  $outLog = Join-Path $logsDir "$Name.out.log"
  $errLog = Join-Path $logsDir "$Name.err.log"
  $quoted = @('"' + $FilePath + '"') + ($Arguments | ForEach-Object {
    if ($_ -match '\s') { '"' + $_ + '"' } else { $_ }
  })
  $commandLine = ($quoted -join ' ') + " >> `"$outLog`" 2>> `"$errLog`""
  $process = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', $commandLine) `
    -WorkingDirectory $WorkDir -WindowStyle Hidden -PassThru
  Set-Content -Path (Join-Path $localDir "$Name.pid") -Value $process.Id
  return $process
}

$pgBin = Resolve-PgBin
$pgData = Join-Path $repo '.pgdata'
if (-not (Test-Path (Join-Path $pgData 'PG_VERSION'))) {
  throw 'База не инициализирована. См. docs\local-setup.md.'
}

if (-not (Test-Listening 6432)) {
  Write-Host 'Запускаю PostgreSQL на 127.0.0.1:6432…'
  Start-Process -FilePath (Join-Path $pgBin 'pg_ctl.exe') `
    -ArgumentList @('-D', $pgData, '-l', (Join-Path $logsDir 'postgres.log'), 'start') `
    -WindowStyle Hidden | Out-Null
  $pgDeadline = (Get-Date).AddSeconds(60)
  while (-not (Test-Listening 6432) -and (Get-Date) -lt $pgDeadline) {
    Start-Sleep -Milliseconds 500
  }
  if (-not (Test-Listening 6432)) {
    throw 'PostgreSQL не запустился. Смотрите .local\logs\postgres.log.'
  }
} else {
  Write-Host 'PostgreSQL уже запущен.'
}

if (-not (Test-Listening 8010)) {
  $aiPython = Resolve-AiPython
  Write-Host 'Запускаю T-Via AI на 127.0.0.1:8010…'
  Start-Tracked -Name 'ai' -FilePath $aiPython `
    -Arguments @('-X', 'utf8', 'ai_service.py') `
    -WorkDir (Join-Path $repo 'ai-model') | Out-Null
} else {
  Write-Host 'AI-сервис уже слушает порт 8010.'
}

if (-not (Test-Listening 3000)) {
  $node = (Get-Command node -ErrorAction Stop).Source
  Write-Host 'Запускаю API на 127.0.0.1:3000…'
  Start-Tracked -Name 'api' -FilePath $node -Arguments @('dist/main.js') `
    -WorkDir (Join-Path $repo 'apps\api') | Out-Null
} else {
  Write-Host 'API уже слушает порт 3000.'
}

if (-not (Test-Listening 8080)) {
  $npm = (Get-Command npm.cmd -ErrorAction Stop).Source
  Write-Host 'Запускаю сайт на http://localhost:8080…'
  Start-Tracked -Name 'web' -FilePath $npm `
    -Arguments @('run', 'preview', '-w', '@tvia/web') `
    -WorkDir $repo | Out-Null
} else {
  Write-Host 'Сайт уже слушает порт 8080.'
}

Write-Host 'Проверяю сервисы…'
$apiReady = Wait-Http 'http://127.0.0.1:3000/api/v1/health' 90
$aiReady = Wait-Http 'http://127.0.0.1:8010/health' 180
$webReady = Wait-Http 'http://127.0.0.1:8080/' 60

if (-not $apiReady) { Write-Warning 'API не ответил. Лог: .local\logs\api.err.log' }
if (-not $aiReady) { Write-Warning 'AI-сервис не ответил. Лог: .local\logs\ai.err.log' }
if (-not $webReady) { Write-Warning 'Сайт не ответил. Лог: .local\logs\web.err.log' }

Write-Host ''
Write-Host 'T-Via готова:' -ForegroundColor Green
Write-Host '  Сайт:  http://localhost:8080/'
Write-Host '  API:   http://127.0.0.1:3000/api/v1/health'
Write-Host '  AI:    http://127.0.0.1:8010/health'
Write-Host ''
Write-Host 'Демо-вход: schoolchild@tvia.local / schoolchild12345'
Write-Host 'Остановить: stop-navigator.bat'
Write-Host 'Откройте ссылку в браузере.'
