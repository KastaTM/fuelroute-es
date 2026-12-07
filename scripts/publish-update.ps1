<#
.SYNOPSIS
  Publishes the mobile app to EAS Update (channel "production", iOS) from main.

.DESCRIPTION
  1. Checks that the working tree is clean, the branch is main and it matches
     origin/main after `git fetch`.
  2. Checks that EAS CLI is logged in (`eas whoami`). Logging in is the
     owner's job: `npx.cmd eas-cli@latest login`. No token is read or stored.
  3. Runs `scripts/check.ps1 -Only mobile`.
  4. Builds EXPO_PUBLIC_API_URL at runtime as http://<Tailscale MagicDNS name
     of this PC>:<Port> (from `tailscale status --json`), or takes -ApiUrl.
     It is set only for this process and restored at the end; it is never
     written to a file. The value ends up inside the published bundle, which
     is acceptable because it is only reachable inside the tailnet (ADR-004).
  5. Runs `eas update --channel production --environment production
     --platform ios --message "main <sha7>: <subject>"` and prints the
     update group ID. The API host is masked in the output.

  Only iOS is published: Expo Go on the owner's iPhone is the target
  (ADR-002) and the web export fails without react-native-web.
  Compatible with Windows PowerShell 5.1.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/publish-update.ps1
  powershell -ExecutionPolicy Bypass -File scripts/publish-update.ps1 -ApiUrl http://<host>:8000
#>
[CmdletBinding()]
param(
    [string]$ApiUrl,
    [ValidateRange(1, 65535)]
    [int]$Port = 8000,
    [string]$Channel = 'production'
)

$ErrorActionPreference = 'Continue'
$repoRoot = Split-Path -Parent $PSScriptRoot
$mobileDir = Join-Path $repoRoot 'mobile'

function Stop-WithError([string]$Message) {
    Write-Host ('ERROR: {0}' -f $Message) -ForegroundColor Red
    exit 1
}

function Get-TailscalePath {
    $command = Get-Command tailscale -ErrorAction SilentlyContinue
    if ($command) { return $command.Source }
    $fallback = 'C:\Program Files\Tailscale\tailscale.exe'
    if (Test-Path $fallback) { return $fallback }
    return $null
}

Push-Location $repoRoot
try {
    Write-Host '==> Comprobando git' -ForegroundColor Cyan
    $dirty = git status --porcelain
    if ($dirty) {
        Write-Host ($dirty -join "`n")
        Stop-WithError 'El árbol de trabajo no está limpio. Si solo es mobile/tsconfig.json (lo reescribe expo start): git restore mobile/tsconfig.json'
    }
    $branch = git branch --show-current
    if ($branch -ne 'main') { Stop-WithError ('Hay que publicar desde main (rama actual: {0}).' -f $branch) }
    git fetch --quiet origin main
    if ($LASTEXITCODE -ne 0) { Stop-WithError 'git fetch origin main ha fallado.' }
    $head = git rev-parse HEAD
    $remote = git rev-parse origin/main
    if ($head -ne $remote) { Stop-WithError 'main local no coincide con origin/main: haz git pull --ff-only.' }
    $sha = $head.Substring(0, 7)
    $subject = git log -1 --format=%s
    Write-Host ('main = {0}: {1}' -f $sha, $subject)

    Write-Host '==> Comprobando la sesión de EAS' -ForegroundColor Cyan
    Push-Location $mobileDir
    try {
        # Capture everything first: cutting the pipeline short would leave
        # $LASTEXITCODE unreliable in Windows PowerShell 5.1.
        $whoLines = @(npx.cmd --yes eas-cli@latest whoami 2>$null)
        $whoCode = $LASTEXITCODE
    } finally {
        Pop-Location
    }
    $who = if ($whoLines.Count -gt 0) { [string]$whoLines[0] } else { '' }
    if ($whoCode -ne 0 -or -not $who.Trim() -or $who -match 'Not logged in') {
        Stop-WithError 'EAS CLI no tiene sesión iniciada. Ejecuta (lo hace el propietario): cd mobile; npx.cmd eas-cli@latest login'
    }
    Write-Host ('Cuenta de EAS: {0}' -f $who)

    Write-Host '==> scripts/check.ps1 -Only mobile' -ForegroundColor Cyan
    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'check.ps1') -Only mobile
    if ($LASTEXITCODE -ne 0) { Stop-WithError 'Los checks del móvil han fallado: no se publica.' }
    # check.ps1 exports bundles; make sure it left nothing versioned behind.
    if (git status --porcelain) { Stop-WithError 'check.ps1 ha dejado cambios en el árbol de trabajo.' }

    Write-Host '==> URL de la API' -ForegroundColor Cyan
    if (-not $ApiUrl) {
        $tailscale = Get-TailscalePath
        if (-not $tailscale) { Stop-WithError 'No se encuentra Tailscale. Instálalo o pasa -ApiUrl.' }
        try {
            $status = (& $tailscale status --json) -join "`n" | ConvertFrom-Json
        } catch {
            Stop-WithError 'No se pudo leer `tailscale status --json` (¿Tailscale en marcha?). Pasa -ApiUrl.'
        }
        $dnsName = if ($status -and $status.Self) { [string]$status.Self.DNSName } else { '' }
        $dnsName = $dnsName.TrimEnd('.')
        if (-not $dnsName) { Stop-WithError 'Tailscale no devuelve el nombre MagicDNS del PC (¿sesión iniciada y MagicDNS activo?). Pasa -ApiUrl.' }
        $ApiUrl = 'http://{0}:{1}' -f $dnsName, $Port
    }
    $uri = $null
    if (-not [Uri]::TryCreate($ApiUrl, [UriKind]::Absolute, [ref]$uri) -or $uri.Scheme -notin @('http', 'https') -or $uri.UserInfo -or $uri.Query -or $uri.Fragment) {
        Stop-WithError 'La URL de la API debe ser http(s)://<host>:<puerto>, sin credenciales, consulta ni fragmento.'
    }
    $apiHost = $uri.Host
    Write-Host ('EXPO_PUBLIC_API_URL = {0}://<api-host>:{1}' -f $uri.Scheme, $uri.Port)

    Write-Host ('==> eas update (canal {0}, iOS)' -f $Channel) -ForegroundColor Cyan
    $message = 'main {0}: {1}' -f $sha, $subject
    $previousUrl = $env:EXPO_PUBLIC_API_URL
    $env:EXPO_PUBLIC_API_URL = $ApiUrl.TrimEnd('/')
    Push-Location $mobileDir
    try {
        $lines = @(npx.cmd --yes eas-cli@latest update --channel $Channel --environment production --platform ios --message $message --non-interactive 2>&1 |
            ForEach-Object { ("$_" -replace [regex]::Escape($apiHost), '<api-host>') } |
            Where-Object { $_ -notmatch 'npm WARN|NO_COLOR|trace-warnings' })
        $updateCode = $LASTEXITCODE
    } finally {
        Pop-Location
        $env:EXPO_PUBLIC_API_URL = $previousUrl
    }
    $lines | Out-Host
    if ($updateCode -ne 0) { Stop-WithError ('eas update ha fallado (exit {0}).' -f $updateCode) }
    $group = $lines | Select-String -Pattern 'Update group ID\s+(\S+)' | Select-Object -First 1
    if ($group) {
        Write-Host ('PUBLICADO: grupo {0} desde main {1}' -f $group.Matches[0].Groups[1].Value, $sha) -ForegroundColor Green
    } else {
        Write-Host ('PUBLICADO desde main {0} (no se encontró el ID del grupo en la salida)' -f $sha) -ForegroundColor Yellow
    }
} finally {
    Pop-Location
}
exit 0
