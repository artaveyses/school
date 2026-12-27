$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
if (-not (Test-Path '.venv')) { py -m venv .venv }
& .\.venv\Scripts\python.exe -m pip install -r backend\test-requirements.txt
Push-Location mobile
npm install
Pop-Location
Write-Host 'Зависимости установлены.'
