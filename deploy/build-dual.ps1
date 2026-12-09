# Explicit build with capacity preflight; does not start containers or change the active account.
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$drives=@(($env:SystemDrive.TrimEnd(':')),([IO.Path]::GetPathRoot($root).TrimEnd('\').TrimEnd(':')))|Select-Object -Unique
foreach($driveName in $drives){$drive=Get-PSDrive -Name $driveName;if($drive.Free -lt 10GB){throw ('Build blocked: less than 10 GB free on '+$driveName+':')}}
$memory=Get-CimInstance Win32_OperatingSystem
if($memory.FreePhysicalMemory -lt 2MB){throw 'Build blocked: less than 2 GB available RAM. Close unused apps or build on the VPS.'}
$bun=Join-Path (Split-Path -Parent $root) 'runtime/bun.exe'
if(-not (Test-Path -LiteralPath $bun)){$bun=(Get-Command bun -ErrorAction Stop).Source}
Push-Location $root
try{
 & $bun test runner
 if($LASTEXITCODE -ne 0){throw 'Runner tests failed'}
 & $bun build runner/paper-server.ts runner/initialize-demo.ts runner/core-supervisor.ts runner/verify-native-roundtrip.ts --target bun --outdir runner/dist
 if($LASTEXITCODE -ne 0){throw 'Bundle failed'}
 docker compose -f deploy/compose.dual.yml config --quiet
 if($LASTEXITCODE -ne 0){throw 'Compose validation failed'}
 docker compose -f deploy/compose.dual.yml build
 if($LASTEXITCODE -ne 0){throw 'Docker build failed; active native account was not modified'}
 docker compose -f deploy/compose.dual.yml run --rm --no-deps --entrypoint bun core -e "for(const p of ['/app/paper-server.js','/tools/initialize-demo.js','/tools/core-supervisor.js','/tools/verify-native-roundtrip.js'])if(Bun.file(p).size<100)throw Error('Incomplete image: '+p);console.log('Core image files verified')"
 if($LASTEXITCODE -ne 0){throw 'Incomplete core image; do not deploy'}
}finally{Pop-Location}
