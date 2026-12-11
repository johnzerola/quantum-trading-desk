$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$nativeRoot=Split-Path -Parent $root
Set-Location -LiteralPath $root
$env:DATA_FILE=Join-Path $nativeRoot 'data/paper-state.json'
$env:TRADE_DATA_DIR=Join-Path $nativeRoot 'data'
$env:PUBLIC_FEED_DIR=Join-Path $root 'work/public-feed'
$env:OMP_NUM_THREADS='1';$env:NUMBA_NUM_THREADS='1';$env:OPENBLAS_NUM_THREADS='1'
$lock=$null
try{$lock=[IO.File]::Open((Join-Path $root 'work/paper-learning.lock'),[IO.FileMode]::OpenOrCreate,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)}catch{exit 0}
$log=Join-Path $nativeRoot ('logs/learning-'+[DateTime]::UtcNow.ToString('yyyy-MM-dd')+'.log')
try{
 if((Get-PSDrive G).Free -lt 2GB){throw 'Storage low; research paused without deleting history.'}
 & 'G:/TradeAI-Studio/.venv/Scripts/python.exe' (Join-Path $root 'runner/learning-history.py') >> $log 2>&1
 if($LASTEXITCODE -ne 0){throw 'Public history refresh failed; no candidate promotion.'}
 & (Join-Path $nativeRoot 'runtime/bun.exe') (Join-Path $root 'runner/dist/paper-learner.js') >> $log 2>&1
 if($LASTEXITCODE -ne 0){throw 'Learning validation failed; inspect preserved trial history.'}
 $replayReport=Join-Path $env:PUBLIC_FEED_DIR 'replay-reconciliation.json'
 if(-not (Test-Path -LiteralPath $replayReport) -or ((Get-Date)-(Get-Item -LiteralPath $replayReport).LastWriteTime).TotalHours -ge 6){
  & 'G:/TradeAI-Studio/.venv/Scripts/python.exe' (Join-Path $root 'runner/replay_reconcile.py') >> $log 2>&1
  if($LASTEXITCODE -ne 0){throw 'Replay reconciliation mismatch; comparative research stopped, demo limits unchanged.'}
 }
 $challengerReport=Join-Path $env:PUBLIC_FEED_DIR 'quantlab-challengers.json'
 if(-not (Test-Path -LiteralPath $challengerReport) -or ((Get-Date)-(Get-Item -LiteralPath $challengerReport).LastWriteTime).TotalMinutes -ge 30){
  & 'G:/TradeAI-Studio/.venv/Scripts/python.exe' (Join-Path $root 'runner/quantlab_challengers.py') >> $log 2>&1
  if($LASTEXITCODE -ne 0){throw 'Targeted challengers failed; no promotion.'}
 }
 $regimeReport=Join-Path $env:PUBLIC_FEED_DIR 'regime-research.json'
 if(-not (Test-Path -LiteralPath $regimeReport) -or ((Get-Date)-(Get-Item -LiteralPath $regimeReport).LastWriteTime).TotalHours -ge 6){
  & 'G:/TradeAI-Studio/.venv/Scripts/python.exe' (Join-Path $root 'runner/regime_research.py') >> $log 2>&1
  if($LASTEXITCODE -ne 0){throw 'Comparative regime research failed; no promotion.'}
 }
 $gpuReport=Join-Path $env:PUBLIC_FEED_DIR 'gpu-scenarios.json'
 if(-not (Test-Path -LiteralPath $gpuReport) -or ((Get-Date)-(Get-Item -LiteralPath $gpuReport).LastWriteTime).TotalHours -ge 6){
  & 'G:/TradeAI-Studio/.venv/Scripts/python.exe' (Join-Path $root 'runner/gpu_scenarios.py') >> $log 2>&1
  if($LASTEXITCODE -ne 0){Write-Warning 'Optional GPU research failed; trading and risk limits unchanged.'}
 }
 & 'C:/Users/DINO/AppData/Local/Programs/Python/Python313/python.exe' (Join-Path $root 'runner/archive-backup.py') >> $log 2>&1
 if($LASTEXITCODE -ne 0){throw 'Backup verification failed.'}
 & 'C:/Users/DINO/AppData/Local/Programs/Python/Python313/python.exe' (Join-Path $root 'runner/research_pack.py') >> $log 2>&1
 if($LASTEXITCODE -ne 0){throw 'Frozen-input/diagnostic research pack failed; execution limits unchanged.'}
}finally{if($lock){$lock.Dispose()}}
