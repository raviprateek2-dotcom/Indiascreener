# Run every check the project cares about, inside the containers where
# the toolchain actually lives.
#
# Why this exists: .pre-commit-config.yaml cannot run on a Windows host.
# Its hooks need `pre-commit` on PATH, and the two frontend hooks shell
# out through `bash -c`. Neither exists in PowerShell, so every commit in
# this repo has been made with --no-verify -- which means the checks were
# nominally configured and never actually enforced. A verification step
# that cannot run is worse than none, because it reads as coverage.
#
# Usage:
#     .\verify.ps1            # everything
#     .\verify.ps1 -Backend   # backend only
#     .\verify.ps1 -Frontend  # frontend only
#
# Run it before committing. It is deliberately a script you invoke rather
# than a git hook: hooks that silently do nothing are the problem this is
# fixing, and a hook installed into .git/hooks isn't version controlled
# so it can't be shared anyway.

param(
    [switch]$Backend,
    [switch]$Frontend
)

# Neither flag means both.
if (-not $Backend -and -not $Frontend) {
    $Backend = $true
    $Frontend = $true
}

$ErrorActionPreference = "Continue"
$failures = @()

function Invoke-Check {
    param([string]$Name, [string[]]$Command)

    Write-Host ""
    Write-Host "==> $Name" -ForegroundColor Cyan
    & docker @Command
    if ($LASTEXITCODE -ne 0) {
        $script:failures += $Name
        Write-Host "    FAILED" -ForegroundColor Red
    }
}

if ($Backend) {
    Invoke-Check "backend: ruff format" @("compose", "exec", "-T", "backend", "ruff", "format", "--check", ".")
    Invoke-Check "backend: ruff check"  @("compose", "exec", "-T", "backend", "ruff", "check", ".")
    Invoke-Check "backend: pytest"      @("compose", "exec", "-T", "backend", "pytest", "-q")

    # Previously held to a baseline of 9 rather than zero (comment here
    # used to attribute those to cookies.py/main.py disagreeing with
    # Starlette/slowapi's type stubs). Investigated for real (Prompt 19
    # follow-up, 2026-08-10): the actual 23 errors present at the time
    # were unrelated to that description -- a float**fractional-exponent
    # typeshed quirk in two academic-formula helpers (_cagr,
    # _graham_number), several `dict` (rather than a real value type)
    # annotations in screener/snapshot.py that widened real arithmetic to
    # Any/lost None-narrowing, one heterogeneous-value-type dict sorted
    # by an untyped key in portfolio.py, and two now-stale
    # `# type: ignore` comments (main.py, indianapi/locking.py) that
    # nothing needed anymore. All fixed at the root rather than
    # suppressed; mypy is genuinely clean now, so the baseline is 0.
    Write-Host ""
    Write-Host "==> backend: mypy (baseline 0)" -ForegroundColor Cyan
    $mypyOutput = & docker compose exec -T backend mypy app 2>&1
    $mypyOutput | Write-Host
    $summary = $mypyOutput | Select-String -Pattern "Found (\d+) error"
    if ($summary) {
        $count = [int]$summary.Matches[0].Groups[1].Value
        if ($count -gt 0) {
            $failures += "backend: mypy ($count errors, baseline 0)"
            Write-Host "    FAILED -- $count errors, baseline is 0" -ForegroundColor Red
        }
    }
}

if ($Frontend) {
    # tsc is reported specially. tsconfig.json deliberately includes
    # .next/dev/types (Next generates route types there, and they are
    # worth checking), but the dev server rewrites those files as it
    # runs and can leave them truncated. The resulting errors are
    # syntax errors in generated output, not problems with our source,
    # and treating the two identically sends you looking in the wrong
    # place. Clear them with:
    #     docker compose exec frontend rm -rf .next/dev
    # then load a page once so the dev server regenerates them.
    Write-Host ""
    Write-Host "==> frontend: tsc" -ForegroundColor Cyan
    $tscOutput = & docker compose exec -T frontend npx tsc --noEmit 2>&1
    $tscOutput | Write-Host
    if ($LASTEXITCODE -ne 0) {
        $sourceErrors = $tscOutput | Select-String -Pattern "^(?!\.next[\\/])\S+\.tsx?\("
        if ($sourceErrors) {
            $failures += "frontend: tsc"
            Write-Host "    FAILED" -ForegroundColor Red
        } else {
            Write-Host "    Only generated .next/ artifacts are broken, not source." -ForegroundColor Yellow
            Write-Host "    Fix: docker compose exec frontend rm -rf .next/dev, then load a page." -ForegroundColor Yellow
        }
    }

    Invoke-Check "frontend: eslint" @("compose", "exec", "-T", "frontend", "npx", "eslint", ".")
    Invoke-Check "frontend: vitest" @("compose", "exec", "-T", "frontend", "npm", "test")
}

Write-Host ""
if ($failures.Count -gt 0) {
    Write-Host "FAILED:" -ForegroundColor Red
    $failures | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
    exit 1
}

Write-Host "All checks passed." -ForegroundColor Green
exit 0
