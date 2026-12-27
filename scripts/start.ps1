$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$backend = Join-Path $root 'backend'
$runDir = Join-Path $root '.run'
New-Item -ItemType Directory -Force -Path $runDir | Out-Null
Push-Location $backend
try { & (Join-Path $root '.venv\Scripts\alembic.exe') upgrade head; if ($LASTEXITCODE -ne 0) { throw 'Alembic migration failed.' } }
finally { Pop-Location }
$python = Join-Path $root '.venv\Scripts\python.exe'
$log = Join-Path $runDir 'backend.log'
$err = Join-Path $runDir 'backend-error.log'
$process = Start-Process -FilePath $python -ArgumentList @('-m','uvicorn','app.main:app','--host','0.0.0.0','--port','8000') -WorkingDirectory $backend -WindowStyle Hidden -PassThru -RedirectStandardOutput $log -RedirectStandardError $err
Set-Content -LiteralPath (Join-Path $runDir 'api.pid') -Value $process.Id -Encoding ascii
Write-Host "Backend запущен на http://localhost:8000 (PID $($process.Id)). Лог: $log"
