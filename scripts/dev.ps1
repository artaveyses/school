$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
& (Join-Path $PSScriptRoot 'start.ps1')
Push-Location (Join-Path $root 'mobile')
try { npx --yes @expo/agent-cli@latest start -- --lan }
finally { Pop-Location }
