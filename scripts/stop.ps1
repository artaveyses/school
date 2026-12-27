$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$pidFile = Join-Path $root '.run\api.pid'
if (-not (Test-Path -LiteralPath $pidFile)) { Write-Host 'Запущенный скриптом backend не найден.'; exit 0 }
$serverId = [int](Get-Content -LiteralPath $pidFile -Raw).Trim()
$proc = Get-CimInstance Win32_Process -Filter "ProcessId = $serverId" -ErrorAction SilentlyContinue
$expectedPython = Join-Path $root '.venv\Scripts\python.exe'
if ($proc -and $proc.ExecutablePath -eq $expectedPython -and $proc.CommandLine -match 'uvicorn app\.main:app') {
    Stop-Process -Id $serverId -Force
    Remove-Item -LiteralPath $pidFile -Force
    Write-Host 'Backend остановлен.'
} else {
    Remove-Item -LiteralPath $pidFile -Force
    Write-Host 'PID-файл устарел; чужие процессы не трогал.'
}
