$ErrorActionPreference='Stop'
$projectRoot=Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$feed=Join-Path $projectRoot 'work/public-feed'
New-Item -ItemType Directory -Path $feed -Force | Out-Null
$lock=$null
try{$lock=[System.IO.File]::Open((Join-Path $feed 'watchdog.lock'),[System.IO.FileMode]::OpenOrCreate,[System.IO.FileAccess]::ReadWrite,[System.IO.FileShare]::None)}catch{exit 0}
$report=[ordered]@{at=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds();available=$false;state='checking';recovered=@();errors=@()}
try {
 $python='G:/TradeAI-Studio/.venv/Scripts/pythonw.exe'
 $workers=@(@{file='windows_public_feed.py';args=''},@{file='news_collector.py';args=''},@{file='local_research_services.py';args=''},@{file='quant_engine.py';args=' --loop'})
 $processes=Get-CimInstance Win32_Process -Filter "Name='pythonw.exe' OR Name='python.exe'"
 foreach($worker in $workers){
  $script=Join-Path $projectRoot ('runner/'+$worker.file)
  $matching=@($processes|Where-Object {$_.CommandLine -and $_.CommandLine.Contains('"'+$script+'"')})
  if($matching.Count -eq 0){
   $r=Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine=('"'+$python+'" "'+$script+'"'+$worker.args);CurrentDirectory=$projectRoot}
   if($r.ReturnValue -eq 0){$report.recovered+=@($worker.file)}else{$report.errors+=@('worker_start_failed:'+ $worker.file)}
  }
 }
 $health=$null
 try{$health=Invoke-RestMethod http://127.0.0.1:8787/health -TimeoutSec 8}catch{}
 if(-not $health){
  $engine=& docker info --format '{{.ServerVersion}}' 2>$null
  if($LASTEXITCODE -ne 0){
   $desktop='C:/Program Files/Docker/Docker/Docker Desktop.exe'
   if(Test-Path -LiteralPath $desktop){Start-Process -FilePath $desktop -WindowStyle Hidden;$report.recovered+=@('docker_desktop_requested')}
   $report.state='waiting_for_docker'
  }else{
   & docker compose -p quantum-local -f deploy/compose.local.yml up -d --no-build 2>$null|Out-Null
   $report.recovered+=@('paper_container_requested');$report.state='recovering_container'
  }
 }else{
  $continuity=Invoke-RestMethod http://127.0.0.1:8787/continuity -TimeoutSec 8
  $orders=Invoke-RestMethod http://127.0.0.1:8787/orders -TimeoutSec 8
  $age=([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()-$health.lastRunAt)/1000
  $report.available=$true;$report.state=if($age -le 120 -and -not $health.lastError){'healthy'}else{'degraded'}
  $report.cycleAgeSeconds=[math]::Round($age,1);$report.automation=$health.automation
  $report.forwardExperiment=$health.forwardExperiment;$report.activeAgents=@($continuity.active)
  $report.totalOperations=@($orders).Count;$report.openPositions=@($orders|Where-Object status -eq 'open').Count
  $report.lastError=$health.lastError
  # Restart only a persistently stuck runner, never override a manual pause of entries.
  $previous=$null;try{$previous=Get-Content (Join-Path $feed 'runtime-heartbeat.json') -Raw|ConvertFrom-Json}catch{}
  $faults=0;if($age -gt 120){$faults=1+[int]$previous.stuckChecks}
  $report.stuckChecks=$faults
  if($faults -ge 3){& docker restart quantum-local-paper-runner-1 2>$null|Out-Null;$report.recovered+=@('stuck_paper_runner');$report.stuckChecks=0}
 }
}catch{$report.state='error';$report.errors+=@($_.Exception.Message)}
finally {
 $report.at=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
 $json=$report|ConvertTo-Json -Depth 7 -Compress
 $target=Join-Path $feed 'runtime-heartbeat.json';$temp=$target+'.tmp'
 [System.IO.File]::WriteAllText($temp,$json,(New-Object System.Text.UTF8Encoding($false)))
 Move-Item -LiteralPath $temp -Destination $target -Force
 $journal=Join-Path $feed ('runtime-heartbeats-'+[DateTime]::UtcNow.ToString('yyyy-MM-dd')+'.jsonl')
 [System.IO.File]::AppendAllText($journal,$json+[Environment]::NewLine,(New-Object System.Text.UTF8Encoding($false)))
 if($lock){$lock.Dispose()}
}
