# Run once as administrator. Uses built-in SYSTEM; never asks for a stored password.
$ErrorActionPreference='Stop'
if(-not ([Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){throw 'Windows requires administrator privileges to register startup tasks without login.'}
$root=Split-Path -Parent $PSScriptRoot
$principal=New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Limited
$startup=New-ScheduledTaskTrigger -AtStartup
$repeat=New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(2) -RepetitionInterval (New-TimeSpan -Minutes 1)
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 3) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
foreach($entry in @(@{name='QuantumLocal-Demo-Boot';script='watchdog-native.ps1'},@{name='QuantumLocal-Frontend-Boot';script='watchdog-frontend.ps1'})){
 $action=New-ScheduledTaskAction -Execute powershell.exe -Argument ('-NoProfile -NonInteractive -WindowStyle Hidden -File "'+(Join-Path $PSScriptRoot $entry.script)+'"') -WorkingDirectory $root
 Register-ScheduledTask -TaskName $entry.name -Action $action -Trigger @($startup,$repeat) -Settings $settings -Principal $principal -Force|Out-Null
 Start-ScheduledTask -TaskName $entry.name
}
$action=New-ScheduledTaskAction -Execute powershell.exe -Argument ('-NoProfile -NonInteractive -WindowStyle Hidden -File "'+(Join-Path $PSScriptRoot 'run-paper-learning.ps1')+'"') -WorkingDirectory $root
$learningRepeat=New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(3) -RepetitionInterval (New-TimeSpan -Minutes 15)
$learningSettings=New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 12) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName QuantumLocal-Learning-Boot -Action $action -Trigger @($startup,$learningRepeat) -Settings $learningSettings -Principal $principal -Force|Out-Null
Write-Output 'Startup tasks registered. Verify public TLS, health and data paths under SYSTEM before claiming unattended recovery.'
