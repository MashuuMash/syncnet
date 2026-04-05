param (
    [string]$root = $PSScriptRoot
)

if (-not $root) {
    $root = Get-Location
}

Write-Host "Starting Docker System & Frontend from: $root" -ForegroundColor Green

# Start Docker containers in detached mode and follow logs
Write-Host "Launching Docker Compose Cluster..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd `"$root`"; Write-Host 'Building and scaling backend array (Please wait)...' -ForegroundColor Cyan; docker-compose up --build --scale backend=3 -d; docker-compose logs -f"

# Start Frontend Component
Write-Host "Launching Frontend React App..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd `"$root\syncnet-app`"; npm run dev"