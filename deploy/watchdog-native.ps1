$ErrorActionPreference='Stop'
$projectRoot=Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$nativeRoot=Split-Path -Parent $projectRoot
$feed=Join-Path $projectRoot 'work/public-feed'
$lock=$null
try{$lock=[System.IO.File]::Open((Join-Path $feed 'watchdog.lock'),[System.IO.FileMode]::OpenOrCreate,[System.IO.FileAccess]::ReadWrite,[System.IO.FileShare]::None)}catch{exit 0}
$report=[ordered]@{at=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds();available=$false;state='checking';mode='NATIVE_G';recovered=@();errors=@()}
try {
 $python='G:/TradeAI-Studio/.venv/Scripts/pythonw.exe'
 # Optional local AI: loopback only, existing model files on G, one model at a time.
 $aiServer=$null;try{$aiServer=Invoke-RestMethod http://127.0.0.1:11434/api/version -TimeoutSec 2}catch{}
 if(-not $aiServer -and (Test-Path -LiteralPath 'G:/Ollama/app/ollama.exe')){
  $free=(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory*1024
  $existingOllama=@(Get-CimInstance Win32_Process -Filter "Name='ollama.exe'"|Where-Object {$_.CommandLine -match '\bserve\b'})
  if($free -ge 3000000000 -and -not $existingOllama.Count){
   $env:OLLAMA_MODELS='G:/Ollama/models';$env:OLLAMA_HOST='127.0.0.1:11434';$env:OLLAMA_NUM_PARALLEL='1';$env:OLLAMA_MAX_LOADED_MODELS='1'
   $env:TEMP=Join-Path $nativeRoot 'tmp';$env:TMP=$env:TEMP
   Start-Process -FilePath 'G:/Ollama/app/ollama.exe' -ArgumentList serve -WindowStyle Hidden -RedirectStandardOutput (Join-Path $nativeRoot 'logs/ollama-stdout.log') -RedirectStandardError (Join-Path $nativeRoot 'logs/ollama-stderr.log')
   $report.recovered+=@('optional_local_ollama')
  }
 }
 $processes=Get-CimInstance Win32_Process -Filter "Name='pythonw.exe' OR Name='python.exe' OR Name='powershell.exe' OR Name='bun.exe'"
 foreach($worker in @(@{file='windows_public_feed.py';args=''},@{file='news_collector.py';args=''},@{file='local_research_services.py';args=''},@{file='quant_engine.py';args=' --loop'},@{file='quantlab_bridge.py';args=' --loop'},@{file='swing_io.py';args=' --loop'})){
  $workerPython=if($worker.file -eq 'swing_io.py'){'C:/Users/DINO/AppData/Local/Programs/Python/Python313/pythonw.exe'}else{$python}
  $script=Join-Path $projectRoot ('runner/'+$worker.file)
  $matched=@($processes|Where-Object {$_.CommandLine -and $_.CommandLine.Contains('"'+$script+'"')})
  $snapshot=$null;$maxAge=0
  switch($worker.file){
   'windows_public_feed.py'{$snapshot='price-BTCUSDT.json';$maxAge=120}
   'swing_io.py'{$snapshot='swing-signals.json';$maxAge=600}
   'news_collector.py'{$snapshot='news.json';$maxAge=900}
   'local_research_services.py'{$snapshot='book-BTCUSDT.json';$maxAge=120}
   'quant_engine.py'{$snapshot='technical-context.json';$maxAge=1200}
   'quantlab_bridge.py'{$snapshot='quantlab-signals.json';$maxAge=180}
  }
  $stale=$false
  try{$file=Get-Item -LiteralPath (Join-Path $feed $snapshot);$stale=((Get-Date)-$file.LastWriteTime).TotalSeconds -gt $maxAge}catch{$stale=$true}
  # Allow cold imports/first collection before deciding a worker is stuck.
  if($stale -and $matched.Count -and @($matched|Where-Object {((Get-Date)-$_.CreationDate).TotalSeconds -lt 180}).Count -eq 0){
   foreach($proc in $matched){Stop-Process -Id $proc.ProcessId -ErrorAction SilentlyContinue}
   $matched=@();$report.recovered+=@('stale_worker:'+ $worker.file)
  }
  if(-not $matched.Count -and $worker.file -eq 'swing_io.py'){
   Start-Process -FilePath 'C:/Users/DINO/AppData/Local/Programs/Python/Python313/python.exe' -ArgumentList @(('"'+$script+'"'),'--loop') -WindowStyle Hidden -WorkingDirectory $projectRoot -RedirectStandardOutput (Join-Path $nativeRoot 'logs/swing-observer-stdout.log') -RedirectStandardError (Join-Path $nativeRoot 'logs/swing-observer-stderr.log')
   $report.recovered+=@('swing_io.py');continue
  }
  if(-not $matched.Count){
   $r=Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine=('"'+$workerPython+'" "'+$script+'"'+$worker.args);CurrentDirectory=$projectRoot}
   if($r.ReturnValue -eq 0){$report.recovered+=@($worker.file)}else{$report.errors+=@('start_failed:'+ $worker.file)}
  }
 }
 $health=$null;try{$health=Invoke-RestMethod http://127.0.0.1:8787/health -TimeoutSec 5}catch{}
 if(-not $health){
  $launcher=Join-Path $PSScriptRoot 'run-native.ps1'
  $running=@($processes|Where-Object {$_.CommandLine -and $_.CommandLine.Contains('"'+$launcher+'"')})
  $logs=@(Get-ChildItem (Join-Path $nativeRoot 'logs') -Filter 'runner-*.log' -ErrorAction SilentlyContinue|Sort-Object LastWriteTime -Descending)
  $tail=if($logs.Count){(Get-Content $logs[0].FullName -Tail 16)-join ' '}else{''}
  if($tail -match 'state_load_failed|integrity check failed|checksum mismatch'){
   $report.state='integrity_blocked';$report.errors+=@('Carteira inválida: entradas bloqueadas, sem repetir reinícios. Verifique logs e checkpoints.')
  }elseif(-not $running.Count){
   $r=Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine=('powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -File "'+$launcher+'"');CurrentDirectory=$projectRoot}
   $report.state='starting_native';$report.recovered+=@('native_runner')
  }else{$report.state='waiting_for_native'}
 }else{
  $c=Invoke-RestMethod http://127.0.0.1:8787/continuity -TimeoutSec 5
  $a=Invoke-RestMethod http://127.0.0.1:8787/account -TimeoutSec 5
  $age=([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()-$health.lastRunAt)/1000
  $report.available=$true;$report.state=if($age -le 120 -and -not $health.lastError){'healthy'}else{'degraded'}
  $report.automation=$health.automation;$report.forwardExperiment=$health.forwardExperiment
  $report.activeAgents=@($c.active);$report.totalOperations=$a.totalRecordedOperations
  $report.entryChecks=$c.entryChecks
  $report.detailedOperations=$a.detailedOperations;$report.balance=$a.balance;$report.realized=$a.realized
  $report.openPositions=@((Invoke-RestMethod http://127.0.0.1:8787/orders -TimeoutSec 5)|Where-Object status -eq 'open').Count
  $report.cycleAgeSeconds=[math]::Round($age,1);$report.lastError=$health.lastError
  $drive=Get-PSDrive G;$report.dataDriveFreeGB=[math]::Round($drive.Free/1GB,2)
  if($drive.Free -lt 2GB){
   Invoke-RestMethod -Uri http://127.0.0.1:8787/paper/automation -Method Post -Headers @{Origin='http://127.0.0.1:8787'} -ContentType application/json -Body '{"enabled":false}' -TimeoutSec 5|Out-Null
   $report.automation=$false;$report.state='storage_low_entries_paused'
   $report.errors+=@('Menos de 2GB livres no G: novas entradas pausadas; saídas continuam gerenciadas. Sem retomada automática.')
  }
  $previous=$null;try{$previous=Get-Content (Join-Path $feed 'runtime-heartbeat.json') -Raw|ConvertFrom-Json}catch{}
  $report.stuckChecks=if($age -gt 120){1+[int]$previous.stuckChecks}else{0}
  if($health.lastError -match 'Persistence|integrity|checksum'){$report.state='integrity_blocked'}
  elseif($report.stuckChecks -ge 3){
   $nativeExe=Join-Path $nativeRoot 'runtime/bun.exe'
   foreach($proc in $processes){
    if($proc.ExecutablePath -eq $nativeExe -and $proc.CommandLine.Contains('runner/dist/paper-server.js')){Stop-Process -Id $proc.ProcessId -ErrorAction SilentlyContinue}
   }
   $report.recovered+=@('stuck_native_runner_stopped');$report.stuckChecks=0
  }
 }
}catch{$report.state='error';$report.errors+=@($_.Exception.Message)}
finally{
 $report.at=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds();$json=$report|ConvertTo-Json -Depth 7 -Compress
 $target=Join-Path $feed 'runtime-heartbeat.json';$temp=$target+'.tmp'
 [System.IO.File]::WriteAllText($temp,$json,(New-Object System.Text.UTF8Encoding($false)));Move-Item -LiteralPath $temp -Destination $target -Force
 $journal=Join-Path $feed ('runtime-heartbeats-'+[DateTime]::UtcNow.ToString('yyyy-MM-dd')+'.jsonl')
 [System.IO.File]::AppendAllText($journal,$json+[Environment]::NewLine,(New-Object System.Text.UTF8Encoding($false)))
 if($lock){$lock.Dispose()}
}
