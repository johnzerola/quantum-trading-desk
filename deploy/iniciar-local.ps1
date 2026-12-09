$ErrorActionPreference='Stop'
& (Join-Path $PSScriptRoot 'install-native.ps1')
& (Join-Path $PSScriptRoot 'watchdog-native.ps1')
Start-Process 'http://127.0.0.1:8787/dashboard'
exit 0
# Legacy Docker launcher below is retained only as migration history; never executed.
$projectRoot=Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$collector=Join-Path $projectRoot 'runner/windows_public_feed.py'
$python='G:/TradeAI-Studio/.venv/Scripts/pythonw.exe'
$started=Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine=('"'+$python+'" "'+$collector+'"');CurrentDirectory=$projectRoot}
if($started.ReturnValue -ne 0){throw 'Falha ao iniciar coletor público'}
$newsCollector=Join-Path $projectRoot 'runner/news_collector.py'
$newsStarted=Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine=('"'+$python+'" "'+$newsCollector+'"');CurrentDirectory=$projectRoot}
if($newsStarted.ReturnValue -ne 0){throw 'Falha ao iniciar monitor de notícias'}
$researchService=Join-Path $projectRoot 'runner/local_research_services.py'
$researchStarted=Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine=('"'+$python+'" "'+$researchService+'"');CurrentDirectory=$projectRoot}
if($researchStarted.ReturnValue -ne 0){throw 'Falha ao iniciar análise local'}
$quantService=Join-Path $projectRoot 'runner/quant_engine.py'
$quantStarted=Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine=('"'+$python+'" "'+$quantService+'" --loop');CurrentDirectory=$projectRoot}
if($quantStarted.ReturnValue -ne 0){throw 'Falha ao iniciar motores quantitativos'}
bun build runner/paper-server.ts --target=bun --outfile runner/dist/paper-server.js
if($LASTEXITCODE -ne 0){throw 'Falha ao gerar bundle local'}
docker compose -p quantum-local -f deploy/compose.local.yml up -d --build
if($LASTEXITCODE -ne 0){throw 'Docker falhou; abra Docker Desktop e confira os logs.'}
Start-Process 'http://127.0.0.1:8787/dashboard'
