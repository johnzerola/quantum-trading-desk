$ErrorActionPreference='Stop'
$projectRoot=Split-Path -Parent $PSScriptRoot
$script=Join-Path $PSScriptRoot 'watchdog-local.ps1'
$taskName='QuantumLocal-Demo-Watchdog'
$existing=Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
if($existing -and -not ($existing.Actions.Arguments -like ('*'+$script+'*'))){throw 'Nome de tarefa ocupado por outro projeto; nada alterado.'}
$user=[System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$action=New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -NonInteractive -WindowStyle Hidden -File "'+$script+'"') -WorkingDirectory $projectRoot
$periodic=New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 1)
$logon=New-ScheduledTaskTrigger -AtLogOn -User $user
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 3) -MultipleInstances IgnoreNew
$principal=New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger @($periodic,$logon) -Settings $settings -Principal $principal -Description 'Supervisiona somente o demo QuantumLocal; preserva pausa manual e registra continuidade.' -Force|Out-Null
Start-ScheduledTask -TaskName $taskName
Write-Output 'Supervisor registrado a cada minuto e ao entrar no Windows.'
