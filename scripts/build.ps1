$ErrorActionPreference = 'Stop'
Set-Location (Join-Path (Split-Path $PSScriptRoot -Parent) 'mobile')
npx eas-cli@latest build --platform ios --profile production
