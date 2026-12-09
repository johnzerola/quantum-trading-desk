$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$user=[Security.Principal.WindowsIdentity]::GetCurrent().Name
$script=Join-Path $PSScriptRoot 'watchdog-frontend.ps1'
$existing=Get-ScheduledTask -TaskName QuantumLocal-Frontend-Watchdog -ErrorAction SilentlyContinue
if($existing -and $existing.Actions.Arguments -notlike '*Quantum-Trading-Desk*watchdog-frontend.ps1*'){throw 'Existing task belongs to a different project'}
$action=New-ScheduledTaskAction -Execute powershell.exe -Argument ('-NoProfile -NonInteractive -WindowStyle Hidden -File "'+$script+'"') -WorkingDirectory $root
$trigger=New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 1)
$logon=New-ScheduledTaskTrigger -AtLogOn -User $user
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 2)
$principal=New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName QuantumLocal-Frontend-Watchdog -Action $action -Trigger @($trigger,$logon) -Settings $settings -Principal $principal -Description 'Supervisiona somente a interface compilada do Trade; nenhuma alteração no saldo ou automação.' -Force|Out-Null
Start-ScheduledTask -TaskName QuantumLocal-Frontend-Watchdog
