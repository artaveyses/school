$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
Push-Location backend
& ..\.venv\Scripts\python.exe -m pytest -q
$backendCode = $LASTEXITCODE
Pop-Location
if ($backendCode -ne 0) { exit $backendCode }
Push-Location mobile
npx @expo/agent-cli typecheck
$code = $LASTEXITCODE
if ($code -eq 0) { npx eslint App.tsx src/app src/store.ts src/api.ts; $code = $LASTEXITCODE }
if ($code -eq 0) { npx expo export --platform ios; $code = $LASTEXITCODE }
Pop-Location
exit $code
