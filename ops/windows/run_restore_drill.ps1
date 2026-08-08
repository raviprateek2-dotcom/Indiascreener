# Windows Task Scheduler wrapper for ops/restore_drill.sh.
# Same rationale as run_backup.ps1 -- see that file's header comment for
# why the bash command has zero embedded quotes (PowerShell 5.1's
# native-executable argument re-quoting mangles nested double-quoted
# bash syntax passed as a single argument -- confirmed for real).

$ErrorActionPreference = "Stop"
Set-Location "C:\FP"

$logDir = "C:\FP\logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = "C:\FP\logs\restore_drill.log"
$alertFile = Join-Path $logDir "RESTORE_DRILL_FAILED.txt"

$timestamp = Get-Date -Format "yyyy-MM-ddTHH:mm:ssK"
Add-Content -Path $logFile -Value "`n=== Run started $timestamp ===" -Encoding utf8

$bash = "C:\Program Files\Git\bin\bash.exe"
& $bash -lc 'cd /c/FP && ./ops/restore_drill.sh >> logs/restore_drill.log 2>&1'
$exitCode = $LASTEXITCODE

if ($exitCode -ne 0) {
    $msg = "RESTORE DRILL FAILED at $timestamp -- exit code $exitCode. See $logFile. " +
           "This is the 14A kill criterion: stop other work until this passes again."
    Set-Content -Path $alertFile -Value $msg -Encoding utf8
    Add-Content -Path $logFile -Value $msg -Encoding utf8
    exit $exitCode
} else {
    if (Test-Path $alertFile) { Remove-Item $alertFile -Force }
    Add-Content -Path $logFile -Value "Restore drill PASSED at $timestamp" -Encoding utf8
}
