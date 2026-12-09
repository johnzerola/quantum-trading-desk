# Publish an already compiled local Node release; never touches wallet, API keys or trading state.
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$output=Join-Path $root '.output'
$meta=Get-Content (Join-Path $output 'nitro.json') -Raw|ConvertFrom-Json
if($meta.preset -ne 'node-server'){throw 'Frontend build must use NITRO_PRESET=node-server'}
$release=[IO.Path]::GetFullPath((Join-Path $root ('work/frontend-releases/'+(Get-Date -Format 'yyyyMMdd-HHmmss'))))
if(-not $release.StartsWith([IO.Path]::GetFullPath((Join-Path $root 'work/frontend-releases'))+'\')){throw 'Unexpected release path'}
if(Test-Path -LiteralPath $release){throw 'Release already exists'}
New-Item -ItemType Directory -Path $release|Out-Null
Get-ChildItem -LiteralPath $output -Force|Copy-Item -Destination $release -Recurse
$entry=Join-Path $release 'server/index.mjs'
if((Get-Item -LiteralPath $entry).Length -lt 100){throw 'Incomplete release; keep active frontend unchanged'}
$marker=Join-Path $root 'work/frontend-active.json'
@{serverEntry=$entry;builtAt=$meta.date;publishedAt=[DateTimeOffset]::UtcNow.ToString('o');sha256=(Get-FileHash $entry -Algorithm SHA256).Hash}|ConvertTo-Json|Set-Content -LiteralPath ($marker+'.tmp') -Encoding UTF8
Move-Item -LiteralPath ($marker+'.tmp') -Destination $marker -Force
$processes=Get-CimInstance Win32_Process -Filter "Name='bun.exe' OR Name='node.exe'"
foreach($p in $processes){
 if(($p.ExecutablePath -eq 'G:\Quantum-Trading-Desk\runtime\bun.exe' -and $p.CommandLine -like '*runner/dist/frontend-gateway.js*') -or ($p.Name -eq 'node.exe' -and ($p.CommandLine -like '* ./.output/server/index.mjs*' -or $p.CommandLine -like '*\work\frontend-releases\*\server\index.mjs*'))){Stop-Process -Id $p.ProcessId -ErrorAction SilentlyContinue}
}
$r=Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine=('powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -File "'+(Join-Path $PSScriptRoot 'run-frontend.ps1')+'"');CurrentDirectory=$root}
if($r.ReturnValue -ne 0){throw 'Frontend launch failed; trading executor unchanged'}
@{frontend='http://127.0.0.1:8090/';release=$release;launcherPid=$r.ProcessId}|ConvertTo-Json -Compress
