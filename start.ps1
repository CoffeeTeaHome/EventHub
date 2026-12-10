param([switch]$Production)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

function Invoke-Npm {
    param([Parameter(Mandatory = $true)][string[]]$NpmArgs)
    & npm @NpmArgs
    if ($LASTEXITCODE -ne 0) {
        throw "npm $($NpmArgs -join ' ') завершился с кодом $LASTEXITCODE. Исправьте указанную ошибку и запустите скрипт снова."
    }
}

function New-Secret {
    $bytes = New-Object byte[] 48
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    [Convert]::ToBase64String($bytes)
}

Write-Host '=== EVENTHUB / LOCAL START ===' -ForegroundColor Cyan
$nodeText = (& node --version 2>&1).ToString().Trim()
if ($LASTEXITCODE -ne 0) { throw 'Node.js не найден. Установите Node.js 24 LTS.' }
$nodeVersion = [version]($nodeText.TrimStart('v'))
$npmText = (& npm --version 2>&1).ToString().Trim()
if ($LASTEXITCODE -ne 0) { throw 'npm не найден. Переустановите Node.js с npm.' }
Write-Host "Node.js $nodeText | npm $npmText"
if ($nodeVersion -lt [version]'20.19.0') {
    throw 'Требуется Node.js 20.19 или новее. Рекомендуется установленный у вас Node.js 24 LTS.'
}

$mongoPort = Test-NetConnection -ComputerName 127.0.0.1 -Port 27017 -InformationLevel Quiet -WarningAction SilentlyContinue
if (-not $mongoPort) {
    throw 'MongoDB не отвечает на 127.0.0.1:27017. Запустите службу MongoDB Windows и повторите запуск.'
}

$apiEnv = Join-Path $root 'api\.env'
if (-not (Test-Path $apiEnv)) {
    @"
MONGODB_URI=mongodb://127.0.0.1:27017/eventhub_ready?replicaSet=eventhub-rs
JWT_SECRET=$(New-Secret)
PORT=3000
WEB_ORIGIN=http://localhost:3001
REPORT_SERVICE_URL=http://localhost:3002
REPORT_INTERNAL_KEY=$(New-Secret)
"@ | Set-Content -Path $apiEnv -Encoding ascii
    Write-Host 'Создан api/.env.' -ForegroundColor Green
}

$apiEnvLines = Get-Content $apiEnv
$keyLine = $apiEnvLines | Where-Object { $_ -like 'REPORT_INTERNAL_KEY=*' } | Select-Object -First 1
if (-not $keyLine) {
    $reportKey = New-Secret
    Add-Content -Path $apiEnv -Value "REPORT_INTERNAL_KEY=$reportKey" -Encoding ascii
    $keyLine = "REPORT_INTERNAL_KEY=$reportKey"
}
$reportKey = $keyLine.Substring('REPORT_INTERNAL_KEY='.Length)

$reportEnv = Join-Path $root 'report-service\.env'
if (Test-Path $reportEnv) {
    $reportLines = @(Get-Content $reportEnv | Where-Object { $_ -notlike 'INTERNAL_KEY=*' })
    $reportLines += "INTERNAL_KEY=$reportKey"
    $reportLines | Set-Content -Path $reportEnv -Encoding ascii
} else {
    "PORT=3002`nINTERNAL_KEY=$reportKey" | Set-Content -Path $reportEnv -Encoding ascii
    Write-Host 'Создан report-service/.env.' -ForegroundColor Green
}

$webEnv = Join-Path $root 'web\.env.local'
if (-not (Test-Path $webEnv)) {
    "NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1`nNEXT_PUBLIC_SOCKET_URL=http://localhost:3000" | Set-Content -Path $webEnv -Encoding ascii
    Write-Host 'Создан web/.env.local.' -ForegroundColor Green
}

if (-not (Test-Path (Join-Path $root 'node_modules')) -or -not (Test-Path (Join-Path $root 'package-lock.json'))) {
    Write-Host "`nУстанавливаю зависимости workspaces. При первом запуске это может занять несколько минут..." -ForegroundColor Yellow
    Invoke-Npm -NpmArgs @('install')
}

if (-not (Test-Path (Join-Path $root '.eventhub-seeded'))) {
    Write-Host "`nСоздаю демонстрационные аккаунты и данные в eventhub_ready..." -ForegroundColor Yellow
    Invoke-Npm -NpmArgs @('run', 'seed', '-w', 'api')
    New-Item -ItemType File -Path (Join-Path $root '.eventhub-seeded') -Force | Out-Null
}

Write-Host "`nЗапускаю три части EventHub:" -ForegroundColor Cyan
Write-Host '  Frontend:       http://localhost:3001'
Write-Host '  Backend:        http://localhost:3000/api/v1'
Write-Host '  Swagger:        http://localhost:3000/api/docs'
Write-Host '  GraphQL:        http://localhost:3000/graphql'
Write-Host '  Report service: http://localhost:3002/health'
Write-Host "`nДля остановки нажмите Ctrl+C в этом окне." -ForegroundColor Yellow
if ($Production) {
    Write-Host "`nСобираю production-версии API, сайта и сервиса отчётов..." -ForegroundColor Yellow
    Invoke-Npm -NpmArgs @('run', 'build')
    Invoke-Npm -NpmArgs @('run', 'start:prod')
} else {
    Invoke-Npm -NpmArgs @('run', 'dev')
}
