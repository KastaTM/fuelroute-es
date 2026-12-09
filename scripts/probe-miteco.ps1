<#
.SYNOPSIS
  Measures how often MITECO publishes new prices (brief 07, increment D).

.DESCRIPTION
  Probe mode (default): every -IntervalMinutes (15), calls the backend on this
  PC's Tailscale address with a fixed public query, Madrid (MITECO municipality ID 4354, not the INE code)
  and Gasolina 95 E5 (fuel 1): GET /stations/search. No personal coordinates
  are used. With the cache at 10 min fresh, each call after 10 min triggers a
  background refresh, and the backend logs `miteco fetch ... reported_at=...
  prices_sha=...` in server.log. Stop it with Ctrl+C. The IP is not printed.

  -Report: reads %LOCALAPPDATA%\FuelRouteES\logs\server.log (and .1 to .3),
  extracts the `miteco fetch` lines that carry `prices_sha`, and prints, per
  operation, every download with MITECO's reported time and the prices
  fingerprint, marking changes, plus a summary: covered hours (gaps longer
  than 30 min are not counted), number of price changes and the interval
  between changes. Log lines are already IP-redacted.

  Changes no system setting and creates no scheduled task.
  Compatible with Windows PowerShell 5.1.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/probe-miteco.ps1
  powershell -ExecutionPolicy Bypass -File scripts/probe-miteco.ps1 -Report
#>
[CmdletBinding()]
param(
    [switch]$Report,
    [ValidateRange(1, 120)]
    [int]$IntervalMinutes = 15,
    [ValidateRange(1, 65535)]
    [int]$Port = 8000,
    [string]$LogDir = (Join-Path $env:LOCALAPPDATA 'FuelRouteES\logs')
)

$ErrorActionPreference = 'Stop'
$gapLimit = [TimeSpan]::FromMinutes(30)

function Get-TailscaleIPv4 {
    $command = Get-Command tailscale -ErrorAction SilentlyContinue
    $exe = if ($command) { $command.Source } elseif (Test-Path 'C:\Program Files\Tailscale\tailscale.exe') { 'C:\Program Files\Tailscale\tailscale.exe' } else { $null }
    if (-not $exe) { throw 'No se encuentra Tailscale.' }
    $ip = (& $exe ip -4 | Select-Object -First 1)
    if (-not $ip -or $ip.Trim() -notmatch '^100\.') { throw 'Tailscale no tiene una IP 100.x (¿sesión iniciada?).' }
    return $ip.Trim()
}

function Get-Median([double[]]$Values) {
    $sorted = $Values | Sort-Object
    $n = $sorted.Count
    if ($n % 2 -eq 1) { return $sorted[[int][math]::Floor($n / 2)] }
    return ($sorted[$n / 2 - 1] + $sorted[$n / 2]) / 2
}

if (-not $Report) {
    $ip = Get-TailscaleIPv4
    $url = 'http://{0}:{1}/stations/search?municipality_id=4354&fuel=1' -f $ip, $Port
    Write-Host ('Sonda cada {0} min contra el backend (Madrid, Gasolina 95 E5). Ctrl+C para parar.' -f $IntervalMinutes)
    while ($true) {
        $stamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
        try {
            $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 60
            Write-Host ('{0} HTTP {1}' -f $stamp, $response.StatusCode)
        } catch {
            $status = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { $_.Exception.GetType().Name }
            Write-Host ('{0} FALLO {1}' -f $stamp, $status) -ForegroundColor Yellow
        }
        Start-Sleep -Seconds ($IntervalMinutes * 60)
    }
}

$files = @('server.log.3', 'server.log.2', 'server.log.1', 'server.log') |
    ForEach-Object { Join-Path $LogDir $_ } | Where-Object { Test-Path $_ }
if (-not $files) { throw ('No hay server.log en {0}' -f $LogDir) }
$pattern = '^(?<ts>\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}),\d+ INFO \[[^\]]+\] miteco fetch operation=(?<op>\S+) .* reported_at=(?<rep>\S+) prices_sha=(?<sha>[0-9a-f]{12})$'
$rows = foreach ($file in $files) {
    # The running backend keeps server.log open for writing: share it.
    $stream = New-Object IO.FileStream($file, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
    $reader = New-Object IO.StreamReader($stream, [Text.Encoding]::UTF8)
    try { $content = $reader.ReadToEnd() } finally { $reader.Dispose() }
    foreach ($line in ($content -split "`r?`n")) {
        $m = [regex]::Match($line, $pattern)
        if ($m.Success) {
            [pscustomobject]@{
                Downloaded = [datetime]::ParseExact($m.Groups['ts'].Value, 'yyyy-MM-dd HH:mm:ss', [Globalization.CultureInfo]::InvariantCulture)
                Operation  = $m.Groups['op'].Value
                ReportedAt = $m.Groups['rep'].Value
                PricesSha  = $m.Groups['sha'].Value
            }
        }
    }
}
if (-not $rows) { Write-Host 'No hay líneas con prices_sha todavía.'; exit 0 }

foreach ($group in ($rows | Group-Object Operation)) {
    $items = @($group.Group | Sort-Object Downloaded)
    Write-Host ''
    Write-Host ('==> operation={0} ({1} descargas)' -f $group.Name, $items.Count) -ForegroundColor Cyan
    $covered = [TimeSpan]::Zero
    $changes = @()      # observed changes: time and continuous segment
    $gapChanges = 0     # changes found right after a gap: time unknown
    $segment = 0
    $previous = $null
    $table = foreach ($item in $items) {
        $mark = ''
        if ($previous) {
            $gap = $item.Downloaded - $previous.Downloaded
            # A non-positive gap (clock change) or a long one is not coverage
            # and starts a new continuous segment.
            $inWindow = $gap -gt [TimeSpan]::Zero -and $gap -le $gapLimit
            if ($inWindow) { $covered += $gap } else { $mark = 'hueco '; $segment++ }
            if ($item.PricesSha -ne $previous.PricesSha) {
                $mark += 'PRECIOS'
                if ($inWindow) {
                    $changes += [pscustomobject]@{ At = $item.Downloaded; Segment = $segment }
                } else {
                    $gapChanges++
                }
            }
            if ($item.ReportedAt -ne $previous.ReportedAt) { $mark += ' fecha' }
        }
        $previous = $item
        [pscustomobject]@{ Descarga = $item.Downloaded.ToString('yyyy-MM-dd HH:mm'); Fecha_MITECO = $item.ReportedAt; Huella = $item.PricesSha; Cambio = $mark.Trim() }
    }
    $table | Format-Table -AutoSize | Out-String -Width 200 | Write-Host
    Write-Host ('Horas cubiertas (huecos > 30 min excluidos): {0:N1}' -f $covered.TotalHours)
    Write-Host ('Cambios de precios observados: {0} (más {1} tras un hueco, con hora desconocida)' -f $changes.Count, $gapChanges)
    # Intervals only between consecutive observed changes in the same
    # continuous segment (no gap in between).
    $intervals = @(for ($i = 1; $i -lt $changes.Count; $i++) {
        if ($changes[$i].Segment -eq $changes[$i - 1].Segment) {
            ($changes[$i].At - $changes[$i - 1].At).TotalMinutes
        }
    })
    if ($intervals.Count -ge 1) {
        Write-Host ('Minutos entre cambios consecutivos (sin huecos): mínimo {0:N0}, mediana {1:N0}, máximo {2:N0} ({3} intervalos)' -f ($intervals | Measure-Object -Minimum).Minimum, (Get-Median $intervals), ($intervals | Measure-Object -Maximum).Maximum, $intervals.Count)
    } else {
        Write-Host 'Minutos entre cambios: sin intervalos completos todavía.'
    }
}
