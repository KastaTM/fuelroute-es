<#
.SYNOPSIS
  Runs the same steps as the `backend` and `mobile` CI jobs, in order.

.DESCRIPTION
  Stops at the first failing step, prints a summary of every step and exits
  with a non-zero code on failure. Compatible with Windows PowerShell 5.1.
  The `security` job only runs in CI.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/check.ps1
  powershell -ExecutionPolicy Bypass -File scripts/check.ps1 -Only backend
#>
[CmdletBinding()]
param(
    [ValidateSet('all', 'backend', 'mobile')]
    [string]$Only = 'all'
)

$ErrorActionPreference = 'Continue'
$repoRoot = Split-Path -Parent $PSScriptRoot

# Keep in sync with .github/workflows/ci.yml and README.md.
$backendSteps = @(
    @{ Name = 'uv sync --locked';                     Exe = 'uv';       Args = @('sync', '--locked') },
    @{ Name = 'ruff format --check';                  Exe = 'uv';       Args = @('run', '--locked', 'ruff', 'format', '--check', '.') },
    @{ Name = 'ruff check';                           Exe = 'uv';       Args = @('run', '--locked', 'ruff', 'check', '.') },
    @{ Name = 'mypy';                                 Exe = 'uv';       Args = @('run', '--locked', 'mypy') },
    @{ Name = 'pytest';                               Exe = 'uv';       Args = @('run', '--locked', 'python', '-m', 'pytest', '-q') }
)
$mobileSteps = @(
    @{ Name = 'npm ci';                               Exe = 'npm.cmd';  Args = @('ci') },
    @{ Name = 'npm run lint';                         Exe = 'npm.cmd';  Args = @('run', 'lint') },
    @{ Name = 'npm run format:check';                 Exe = 'npm.cmd';  Args = @('run', 'format:check') },
    @{ Name = 'npm run typecheck';                    Exe = 'npm.cmd';  Args = @('run', 'typecheck') },
    @{ Name = 'npm run test';                         Exe = 'npm.cmd';  Args = @('run', 'test') },
    @{ Name = 'npx expo install --check';             Exe = 'npx.cmd';  Args = @('expo', 'install', '--check') },
    @{ Name = 'npm run bundle';                       Exe = 'npm.cmd';  Args = @('run', 'bundle') },
    @{ Name = 'npx expo export --platform ios';       Exe = 'npx.cmd';  Args = @('expo', 'export', '--platform', 'ios') }
)

$plan = @()
if ($Only -in @('all', 'backend')) {
    foreach ($s in $backendSteps) { $plan += [pscustomobject]@{ Job = 'backend'; Dir = 'backend'; Step = $s } }
}
if ($Only -in @('all', 'mobile')) {
    foreach ($s in $mobileSteps) { $plan += [pscustomobject]@{ Job = 'mobile'; Dir = 'mobile'; Step = $s } }
}

$results = @()
$failed = $false
foreach ($item in $plan) {
    $label = '{0}: {1}' -f $item.Job, $item.Step.Name
    if ($failed) {
        $results += [pscustomobject]@{ Step = $label; Status = 'No ejecutado'; Seconds = '' }
        continue
    }
    Write-Host ''
    Write-Host ('==> {0}' -f $label) -ForegroundColor Cyan
    $timer = [System.Diagnostics.Stopwatch]::StartNew()
    Push-Location (Join-Path $repoRoot $item.Dir)
    try {
        & $item.Step.Exe @($item.Step.Args)
        $code = $LASTEXITCODE
    } catch {
        Write-Host $_ -ForegroundColor Red
        $code = 1
    } finally {
        Pop-Location
    }
    $timer.Stop()
    $seconds = [math]::Round($timer.Elapsed.TotalSeconds, 1)
    if ($code -eq 0) {
        $results += [pscustomobject]@{ Step = $label; Status = 'Verificado'; Seconds = $seconds }
    } else {
        $results += [pscustomobject]@{ Step = $label; Status = ('Fallido (exit {0})' -f $code); Seconds = $seconds }
        $failed = $true
    }
}

Write-Host ''
Write-Host '==> Resumen' -ForegroundColor Cyan
$results | Format-Table -AutoSize | Out-String -Width 200 | Write-Host

if ($failed) {
    Write-Host 'RESULTADO: FALLIDO' -ForegroundColor Red
    exit 1
}
Write-Host 'RESULTADO: VERIFICADO' -ForegroundColor Green
exit 0
