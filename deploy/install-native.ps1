$ErrorActionPreference='Stop'
$projectRoot=Split-Path -Parent $PSScriptRoot
$script=Join-Path $PSScriptRoot 'watchdog-native.ps1'
$user=[System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$action=New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -NonInteractive -WindowStyle Hidden -File "'+$script+'"') -WorkingDirectory $projectRoot
$trigger=New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 1)
$logon=New-ScheduledTaskTrigger -AtLogOn -User $user
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 2) -MultipleInstances IgnoreNew
$principal=New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$existing=Get-ScheduledTask -TaskName QuantumLocal-Demo-Watchdog -ErrorAction SilentlyContinue
if($existing -and ($existing.Actions.Arguments -notmatch 'review-quantum-20261122|Quantum-Trading-Desk')){throw 'Tarefa existente pertence a outro projeto'}
Register-ScheduledTask -TaskName QuantumLocal-Demo-Watchdog -Action $action -Trigger @($trigger,$logon) -Settings $settings -Principal $principal -Description 'Trade demo nativo no G; sem Docker, carteira SQLite verificada e recuperação supervisionada.' -Force|Out-Null
Start-ScheduledTask -TaskName QuantumLocal-Demo-Watchdog
