# Periodic read-only feedback. Never starts orders or changes a strategy.
$ErrorActionPreference='Stop'
$projectRoot=Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$python='C:/Users/DINO/AppData/Local/Programs/Python/Python313/python.exe'
$output=Join-Path $projectRoot 'work/reviews/continuous-strategy-evidence.json'
$log=Join-Path $projectRoot 'work/reviews/continuous-evidence-task.log'
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $output)|Out-Null
if(Test-Path -LiteralPath $log){if((Get-Item -LiteralPath $log).Length -gt 1000000){Move-Item -LiteralPath $log -Destination ($log+'.'+[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss')+'.archive')}}
& $python (Join-Path $projectRoot 'runner/strategy_evidence.py') --feed (Join-Path $projectRoot 'work/public-feed') --output $output --paths 10000 >> $log 2>&1
exit $LASTEXITCODE
