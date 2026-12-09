# Front-end observer only; never changes trading automation or wallet state.
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$work=Join-Path $root 'work'
if(-not (Test-Path (Join-Path $work 'frontend-active.json'))){return}
$lock=$null
try{$lock=[IO.File]::Open((Join-Path $work 'frontend-watchdog.lock'),[IO.FileMode]::OpenOrCreate,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)}catch{return}
try{
 $statePath=Join-Path $work 'frontend-runtime.json';$previous=$null
 try{$previous=Get-Content -LiteralPath $statePath -Raw|ConvertFrom-Json}catch{}
 $healthy=$false;try{$healthy=(Invoke-RestMethod 'http://127.0.0.1:8090/frontend-health' -TimeoutSec 6).ok -eq $true}catch{}
 $failures=if($healthy){0}else{1+[int]$previous.failures}
 $all=Get-CimInstance Win32_Process -Filter "Name='bun.exe' OR Name='node.exe'"
 $own=@($all|Where-Object {$_.ExecutablePath -eq 'G:\Quantum-Trading-Desk\runtime\bun.exe' -and $_.CommandLine -like '*runner/dist/frontend-gateway.js*'})
 $recovered=$false
 if(-not $healthy -and (-not $own.Count -or $failures -ge 3)){
  foreach($p in $all){
   if(($p.ExecutablePath -eq 'G:\Quantum-Trading-Desk\runtime\bun.exe' -and $p.CommandLine -like '*runner/dist/frontend-gateway.js*') -or ($p.Name -eq 'node.exe' -and $p.CommandLine -like '*\work\frontend-releases\*\server\index.mjs*')){Stop-Process -Id $p.ProcessId -ErrorAction SilentlyContinue}
  }
  $launcher=Join-Path $PSScriptRoot 'run-frontend.ps1'
  $r=Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine=('powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -File "'+$launcher+'"');CurrentDirectory=$root}
  $recovered=$r.ReturnValue -eq 0;$failures=0
 }
 @{at=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds();healthy=$healthy;failures=$failures;recovered=$recovered;ordersAllowed=$false}|ConvertTo-Json|Set-Content -LiteralPath $statePath -Encoding UTF8
}finally{$lock.Dispose()}
