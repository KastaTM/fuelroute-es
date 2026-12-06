<#
.SYNOPSIS
  Runs the FuelRoute ES backend on this PC's Tailscale address only.

.DESCRIPTION
  Starts `python -m fuelroute.server` from backend/ with uv. The server reads
  the Tailscale IPv4 address at runtime (`tailscale ip -4`), listens only
  there, disables the access log and writes INFO lines to the console and to
  a rotating file (server.log, 1 MB x 3) with IP addresses redacted.

  Default (interactive): runs once. If Tailscale is missing, stopped or logged
  out, prints a clear error and exits with code 3.

  -Supervise (used by the scheduled task from install-server-task.ps1): waits
  for Tailscale (retry every 15 s) and restarts the backend 10 s after it
  stops. Its own events go to supervisor.log in the same folder. No IP is
  written. Compatible with Windows PowerShell 5.1.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/serve.ps1
  powershell -ExecutionPolicy Bypass -File scripts/serve.ps1 -Supervise
#>
[CmdletBinding()]
param(
    [ValidateRange(1, 65535)]
    [int]$Port = 8000,
    [switch]$Supervise,
    [string]$LogDir = (Join-Path $env:LOCALAPPDATA 'FuelRouteES\logs')
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$backendDir = Join-Path $repoRoot 'backend'
# Keep in sync with EXIT_TAILSCALE_UNAVAILABLE in backend/fuelroute/server.py.
$exitTailscaleUnavailable = 3
$tailscaleRetrySeconds = 15
$restartDelaySeconds = 10
$restartWindowMinutes = 10
$maxRestartsPerWindow = 5
$backoffMinutes = 5
$supervisorLogMaxBytes = 1MB

function Get-UvPath {
    $command = Get-Command uv -ErrorAction SilentlyContinue
    if ($command) { return $command.Source }
    $fallback = Join-Path $env:USERPROFILE '.local\bin\uv.exe'
    if (Test-Path $fallback) { return $fallback }
    throw 'No se encuentra uv. Instálalo (ver Requisitos en el README) y vuelve a intentarlo.'
}

function Write-SupervisorLog([string]$Message) {
    $line = '{0} {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
    Write-Host $line
    # A missing folder or a locked file must never stop the supervisor.
    try {
        New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
        $logFile = Join-Path $LogDir 'supervisor.log'
        if ((Test-Path $logFile) -and ((Get-Item $logFile).Length -gt $supervisorLogMaxBytes)) {
            Move-Item -Force $logFile "$logFile.1"
        }
        Add-Content -Path $logFile -Value $line -Encoding UTF8
    } catch {
        Write-Host ('could not write supervisor.log: {0}' -f $_.Exception.GetType().Name)
    }
}

function Invoke-Backend([string]$Uv) {
    Push-Location $backendDir
    try {
        # Out-Host keeps any stdout line out of the function's return value.
        & $Uv run --locked python -m fuelroute.server --port $Port --log-dir $LogDir | Out-Host
        return $LASTEXITCODE
    } finally {
        Pop-Location
    }
}

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$uv = Get-UvPath

if (-not $Supervise) {
    $code = Invoke-Backend $uv
    if ($code -eq $exitTailscaleUnavailable) {
        Write-Host 'El backend no se ha iniciado: Tailscale no está disponible (ver el mensaje anterior).' -ForegroundColor Red
    }
    exit $code
}

Write-SupervisorLog ('supervisor started (port {0})' -f $Port)
$restarts = @()
while ($true) {
    $code = Invoke-Backend $uv
    if ($code -eq $exitTailscaleUnavailable) {
        Write-SupervisorLog ('Tailscale not available; retrying in {0} s' -f $tailscaleRetrySeconds)
        Start-Sleep -Seconds $tailscaleRetrySeconds
        continue
    }
    $now = Get-Date
    $cutoff = $now.AddMinutes(-$restartWindowMinutes)
    $restarts = @($restarts | Where-Object { $_ -ge $cutoff }) + $now
    if ($restarts.Count -gt $maxRestartsPerWindow) {
        Write-SupervisorLog ('backend stopped (exit {0}) {1} times in {2} min; waiting {3} min' -f $code, $restarts.Count, $restartWindowMinutes, $backoffMinutes)
        Start-Sleep -Seconds ($backoffMinutes * 60)
        $restarts = @()
        continue
    }
    Write-SupervisorLog ('backend stopped (exit {0}); restarting in {1} s' -f $code, $restartDelaySeconds)
    Start-Sleep -Seconds $restartDelaySeconds
}
