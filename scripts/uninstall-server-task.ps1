<#
.SYNOPSIS
  Stops and removes the scheduled task that starts the FuelRoute ES backend.

.DESCRIPTION
  CHANGES THE SYSTEM CONFIGURATION: run it yourself or approve each run.

  Stops the task "FuelRoute ES backend" if it is running, stops any
  remaining backend process started by scripts\serve.ps1 (command line with
  `fuelroute.server`) and unregisters the task. It does not delete the logs
  in %LOCALAPPDATA%\FuelRouteES\logs; remove that folder by hand if wanted.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/uninstall-server-task.ps1
#>
[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'High')]
param()

$ErrorActionPreference = 'Stop'
$taskName = 'FuelRoute ES backend'

$task = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
if (-not $task) {
    Write-Host ('No existe la tarea "{0}". Nada que desinstalar.' -f $taskName)
}

if ($task -and $PSCmdlet.ShouldProcess($taskName, 'Detener y eliminar la tarea programada')) {
    if ($task.State -eq 'Running') {
        Stop-ScheduledTask -TaskName $taskName
        Write-Host 'Tarea detenida.'
    }
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
    Write-Host 'Tarea eliminada.'
}

$leftovers = @(Get-CimInstance Win32_Process |
    Where-Object {
        $_.ProcessId -ne $PID -and
        $_.Name -in @('powershell.exe', 'python.exe', 'uv.exe') -and $_.CommandLine -and
        $_.CommandLine -match '-m fuelroute\.server|serve\.ps1"? -Supervise'
    })
foreach ($process in $leftovers) {
    if ($PSCmdlet.ShouldProcess(('{0} (PID {1})' -f $process.Name, $process.ProcessId), 'Detener el proceso del backend')) {
        Stop-Process -Id $process.ProcessId -Force -ErrorAction SilentlyContinue
        Write-Host ('Proceso detenido: {0} (PID {1})' -f $process.Name, $process.ProcessId)
    }
}
