# Windows Task Scheduler wrapper for ops/backup.sh.
#
# Why this exists: docs/BACKUP_RESTORE.md's "Scheduling" section documents
# a real Linux host crontab (correct for the eventual 14B VPS), but this
# machine is Windows -- `crontab` doesn't exist here at all (confirmed:
# `crontab -l` -> "command not found"). Task Scheduler is the real
# equivalent on this host. ops/backup.sh itself is left untouched and
# stays portable to the Linux target; this wrapper is Windows-only glue.
#
# The bash command passed to `-lc` is deliberately as simple as possible
# -- no embedded double quotes, no compound `{ ... }` blocks. Earlier
# versions tried to have bash print its own "=== Run started ===" banner
# inline, which meant nesting double-quoted bash syntax inside a
# PowerShell argument; PowerShell 5.1's native-executable argument
# re-quoting mangled that nesting (confirmed for real: reproduced
# directly, bash reported "syntax error: unexpected end of file" on a
# string that is valid bash on its own). Splitting the banner out to a
# plain PowerShell Add-Content call sidesteps the whole problem: nothing
# with an embedded quote ever crosses the PowerShell-to-bash boundary.

$ErrorActionPreference = "Stop"
Set-Location "C:\FP"

$logDir = "C:\FP\logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = "C:\FP\logs\backup.log"
$alertFile = Join-Path $logDir "BACKUP_FAILED.txt"

$timestamp = Get-Date -Format "yyyy-MM-ddTHH:mm:ssK"
Add-Content -Path $logFile -Value "`n=== Run started $timestamp ===" -Encoding utf8

$bash = "C:\Program Files\Git\bin\bash.exe"
& $bash -lc 'cd /c/FP && ./ops/backup.sh >> logs/backup.log 2>&1'
$exitCode = $LASTEXITCODE

if ($exitCode -ne 0) {
    $msg = "Backup FAILED at $timestamp -- exit code $exitCode. See $logFile"
    Set-Content -Path $alertFile -Value $msg -Encoding utf8
    Add-Content -Path $logFile -Value $msg -Encoding utf8
    exit $exitCode
} else {
    if (Test-Path $alertFile) { Remove-Item $alertFile -Force }
    Add-Content -Path $logFile -Value "Backup succeeded at $timestamp" -Encoding utf8
}
