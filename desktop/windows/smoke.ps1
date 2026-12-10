param([Parameter(Mandatory=$true)][string]$Exe)
$ErrorActionPreference = 'Stop'
$exePath = (Resolve-Path -LiteralPath $Exe).Path
$p = Start-Process -FilePath $exePath -WorkingDirectory (Split-Path $exePath) -PassThru
try {
    $deadline = (Get-Date).AddSeconds(60)
    $found = $false
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 2
        $p.Refresh()
        if ($p.HasExited) { throw "Application exited early: $($p.ExitCode)" }
        if ($p.MainWindowHandle -ne 0 -and $p.MainWindowTitle -like '*VCRP Connect*') { $found = $true; break }
    }
    if (-not $found) { throw 'No VCRP Connect window appeared' }
    Start-Sleep -Seconds 5
    $p.Refresh()
    if ($p.HasExited -or $p.MainWindowHandle -eq 0) { throw 'Application window did not survive startup' }
    Write-Host 'PASS: packaged Windows app opened a visible window and survived startup'
} finally {
    $p.Refresh()
    if (-not $p.HasExited) { & taskkill.exe /PID $p.Id /T /F | Out-Host }
}
