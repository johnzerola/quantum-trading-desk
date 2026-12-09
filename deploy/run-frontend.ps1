# Local front-end observer, same-origin read-only proxy to the native core. Never starts trading.
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$env:VITE_RUNNER_URL='/trade-api'
$env:VITE_RUNNER_PANEL_URL='http://127.0.0.1:8787/dashboard'
$env:VITE_EXECUTION_OWNER='backend'
$env:TEMP='C:/Users/DINO/AppData/Local/Temp/quantum-frontend-runtime'
$env:TMP=$env:TEMP
New-Item -ItemType Directory -Path $env:TEMP -Force|Out-Null
$log=Join-Path (Split-Path -Parent $root) 'logs/frontend-observer.log'
$env:FRONTEND_RUNNER_URL='http://127.0.0.1:8787'
$env:FRONTEND_PORT='8090';$env:FRONTEND_SSR_PORT='8091'
$active=Join-Path $root 'work/frontend-active.json'
if(Test-Path -LiteralPath $active){
 $release=Get-Content -LiteralPath $active -Raw|ConvertFrom-Json
 $entry=[IO.Path]::GetFullPath([string]$release.serverEntry)
 if(-not $entry.StartsWith([IO.Path]::GetFullPath((Join-Path $root 'work/frontend-releases'))+'\')){throw 'Invalid frontend release path'}
 $env:FRONTEND_SERVER_ENTRY=$entry
}else{$env:FRONTEND_SERVER_ENTRY=Join-Path $root '.output/server/index.mjs'}
if(-not (Test-Path -LiteralPath $env:FRONTEND_SERVER_ENTRY)){throw 'Build the Node frontend before starting it'}
$bun=Join-Path (Split-Path -Parent $root) 'runtime/bun.exe'
$process=Start-Process -FilePath $bun -ArgumentList @('run','runner/dist/frontend-gateway.js') -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput $log -RedirectStandardError ($log+'.stderr') -Wait -PassThru
exit $process.ExitCode
