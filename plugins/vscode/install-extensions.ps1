# Install curated EdgeLab VS Code extensions into the user's shared ~/.vscode/extensions
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$manifest = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'extensions.json') -Raw | ConvertFrom-Json
$code = (Get-Command code -ErrorAction SilentlyContinue).Source
if (-not $code) {
  $candidates = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\Microsoft VS Code\bin\code.cmd'),
    'C:\Program Files\Microsoft VS Code\bin\code.cmd'
  )
  $code = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
}
if (-not $code) {
  throw 'VS Code CLI (code) not found. Install VS Code or use Settings -> VS Code Local Extensions inside EdgeLab.'
}
foreach ($item in $manifest.recommendations) {
  Write-Host ("Installing " + $item.id + " ...")
  & $code --install-extension $item.id
}
Write-Host 'Done. All recommended VS Code extensions are synced.'
