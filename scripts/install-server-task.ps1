<#
.SYNOPSIS
  Registers the scheduled task that starts the FuelRoute ES backend at logon.

.DESCRIPTION
  CHANGES THE SYSTEM CONFIGURATION: run it yourself or approve each run.

  Registers (or replaces) the task "FuelRoute ES backend" for the current
  user. Trigger: when this user logs on to Windows. Action: Windows
  PowerShell runs scripts\serve.ps1 -Supervise in a hidden window, which
  waits for Tailscale and restarts the backend if it stops. Settings: no time
  limit, runs on battery, one instance only, up to 3 task restarts one
  minute apart if the supervisor itself fails. No password is stored and it
  runs without elevation (RunLevel Limited).

  Undo: scripts\uninstall-server-task.ps1. Logs stay in
  %LOCALAPPDATA%\FuelRouteES\logs (server.log, supervisor.log).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/install-server-task.ps1
  powershell -ExecutionPolicy Bypass -File scripts/install-server-task.ps1 -StartNow
#>
[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'High')]
param(
    [ValidateRange(1, 65535)]
    [int]$Port = 8000,
    [switch]$StartNow
)

$ErrorActionPreference = 'Stop'
$taskName = 'FuelRoute ES backend'
$repoRoot = Split-Path -Parent $PSScriptRoot
$serveScript = Join-Path $PSScriptRoot 'serve.ps1'
$user = '{0}\{1}' -f $env:USERDOMAIN, $env:USERNAME

$arguments = '-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "{0}" -Supervise -Port {1}' -f $serveScript, $Port
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arguments -WorkingDirectory $repoRoot
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -StartWhenAvailable `
    -ExecutionTimeLimit ([TimeSpan]::Zero) `
    -RestartCount 3 `
    -RestartInterval (New-TimeSpan -Minutes 1) `
    -MultipleInstances IgnoreNew

Write-Host 'Se va a registrar esta tarea programada:'
Write-Host ('  Nombre:      {0}' -f $taskName)
Write-Host '  Disparador:  al iniciar sesión el usuario actual'
Write-Host ('  Acción:      powershell.exe {0}' -f $arguments)
Write-Host '  Ajustes:     sin límite de tiempo, con batería, una sola instancia, 3 reinicios cada 1 min'
Write-Host '  Deshacer:    scripts\uninstall-server-task.ps1'

if ($PSCmdlet.ShouldProcess($taskName, 'Registrar la tarea programada al iniciar sesión')) {
    Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger `
        -Principal $principal -Settings $settings -Force `
        -Description 'FuelRoute ES: backend solo en la IP de Tailscale (scripts\serve.ps1 -Supervise).' | Out-Null
    Write-Host 'Tarea registrada.'
    if ($StartNow) {
        Start-ScheduledTask -TaskName $taskName
        Write-Host 'Tarea iniciada.'
    }
    Get-ScheduledTask -TaskName $taskName | Select-Object TaskName, State | Format-Table -AutoSize
}
