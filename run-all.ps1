param (
    [string]$root = $PSScriptRoot
)

if (-not $root) {
    $root = Get-Location
}

$services = @(
    @{ Path = "$root\syncnet-backend"; Command = "npm run dev" },
    @{ Path = "$root\syncnet-app";      Command = "npm run dev" }
)

Write-Host "Starting services from: $root" -ForegroundColor Green

foreach ($svc in $services) {
    $path = $svc.Path
    $cmd  = $svc.Command

    Write-Host "Launching: $path" -ForegroundColor Yellow

    Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd `"$path`"; $cmd"
}