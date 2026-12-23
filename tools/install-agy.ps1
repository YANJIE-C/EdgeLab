# Optional local-only install, without editing PATH or the user's profile.
# Google distribution metadata is obtained from the official Antigravity CLI installer.
[CmdletBinding()]
param([switch]$VerifyOnly)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$base = if ($env:EDGELAB_HOME) { [IO.Path]::GetFullPath($env:EDGELAB_HOME) } else { Join-Path $root '.local' }
$dir = Join-Path $base 'tools\agy'
$target = Join-Path $dir 'agy.exe'
$machine = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
if ($machine -ne 'AMD64') { throw 'This helper supports Windows x64. Use EDGELAB_AGY for another official build.' }
function Test-EdgeLabPublisher([string]$file) {
  $item = Get-Item -LiteralPath $file
  if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Refusing a linked file.' }
  $signature = Get-AuthenticodeSignature -FilePath $item.FullName
  if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch '(^|,\s*)O=Google LLC(,|$)') {
    throw 'A valid Google LLC publisher signature is required.'
  }
}
foreach ($entry in @($base, (Join-Path $base 'tools'), $dir)) {
  if ((Test-Path -LiteralPath $entry) -and ((Get-Item -LiteralPath $entry).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw 'Refusing to install into a linked folder.'
  }
}
if (Test-Path -LiteralPath $target) {
  Test-EdgeLabPublisher $target
  Write-Output 'Verified existing local installation. No changes made.'
  return
}
if ($VerifyOnly) { throw 'Not installed in the EdgeLab tools folder.' }
$manifest = Invoke-RestMethod -Uri 'https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/windows_amd64.json' -MaximumRedirection 0 -TimeoutSec 30
if ($manifest.version -notmatch '^\d+\.\d+\.\d+$' -or $manifest.sha512 -notmatch '^[a-f0-9]{128}$' -or
    $manifest.url -notmatch '^https://storage\.googleapis\.com/antigravity-public/antigravity-cli/[\d.-]+/windows-x64/cli_windows_x64\.exe$') {
  throw 'Check the current official Google release manifest.'
}
$null = [IO.Directory]::CreateDirectory($dir)
$stage = Join-Path $dir ('download-' + [guid]::NewGuid().ToString('N') + '.exe')
try {
  Invoke-WebRequest -Uri $manifest.url -TimeoutSec 240 -MaximumRedirection 0 -OutFile $stage
  if ((Get-FileHash -LiteralPath $stage -Algorithm SHA512).Hash -ne $manifest.sha512) { throw 'SHA512 mismatch.' }
  Test-EdgeLabPublisher $stage
  [IO.File]::Move($stage, $target)
  Write-Output ('Installed and verified Antigravity CLI ' + $manifest.version + ' for EdgeLab only.')
} finally {
  if (Test-Path -LiteralPath $stage -PathType Leaf) { Remove-Item -LiteralPath $stage }
}
