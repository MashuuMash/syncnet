# Run multiple services concurrently in separate windows
param (
    [Parameter(Mandatory=$false)]
    [string]$root = (Split-Path -Parent $MyInvocation.MyCommand.Path)
)

# Khai báo danh sách service: mỗi service gồm thư mục con và lệnh chạy
$services = @(
    @{ Path = "$root\syncnet-backend"; Command = "npm run dev" },
    @{ Path = "$root\syncnet-app";      Command = "npm run dev" }
)

foreach ($svc in $services) {
    $path = $svc.Path
    $cmd  = $svc.Command
    Start-Process powershell -ArgumentList "-NoExit", "Set-Location `"$path`"; $cmd"
}

