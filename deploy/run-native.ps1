$ErrorActionPreference='Stop'
$projectRoot=Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$nativeRoot=Split-Path -Parent $projectRoot
$env:DATA_FILE=Join-Path $nativeRoot 'data/paper-state.json'
$env:PUBLIC_FEED_DIR=Join-Path $projectRoot 'work/public-feed'
$env:PORT='8787';$env:RUNNER_HOST='127.0.0.1';$env:RUNNER_READ_ONLY='false'
$env:CORS_ORIGIN='http://127.0.0.1:8787';$env:RESUME_AUTHORIZED_PAPER='true'
$env:TEMP=Join-Path $nativeRoot 'tmp';$env:TMP=$env:TEMP
New-Item -ItemType Directory -Force -Path $env:TEMP,(Join-Path $nativeRoot 'logs')|Out-Null
$log=Join-Path $nativeRoot ('logs/runner-'+(Get-Date -Format 'yyyy-MM-dd')+'.log')
& (Join-Path $nativeRoot 'runtime/bun.exe') run runner/dist/paper-server.js >> $log 2>&1
exit $LASTEXITCODE
