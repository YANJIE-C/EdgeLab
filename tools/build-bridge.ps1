[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$src = Join-Path $root 'bridge'
$manifest = Get-Content -LiteralPath (Join-Path $src 'manifest.json') -Raw | ConvertFrom-Json
if ($manifest.version -notmatch '^\d+\.\d+\.\d+$') { throw 'Unexpected version.' }
$dest = Join-Path $root '.local\releases'
$null = [IO.Directory]::CreateDirectory($dest)
$file = Join-Path $dest ('EdgeLab-for-Zotero-'+$manifest.version+'.xpi')
$tmp = Join-Path $dest ([Guid]::NewGuid().ToString()+'.tmp')
$zip = [IO.Compression.ZipFile]::Open($tmp,[IO.Compression.ZipArchiveMode]::Create)
try {
  foreach ($entry in @('manifest.json','bootstrap.js')) {
    $part = $zip.CreateEntry($entry)
    $part.LastWriteTime = [DateTimeOffset]::new(2026,1,1,0,0,0,[TimeSpan]::Zero)
    $stream = $part.Open()
    try { $stream.Write([IO.File]::ReadAllBytes((Join-Path $src $entry))) } finally { $stream.Dispose() }
  }
} finally { $zip.Dispose() }
$zip = [IO.Compression.ZipFile]::OpenRead($tmp)
try {
  foreach ($entry in $zip.Entries) {
    $stream = $entry.Open()
    try {
      if ((Get-FileHash -InputStream $stream).Hash -ne (Get-FileHash -LiteralPath (Join-Path $src $entry.Name)).Hash) { throw 'XPI verification failed.' }
    } finally { $stream.Dispose() }
  }
} finally { $zip.Dispose() }
[IO.File]::Move($tmp,$file,$true)
Write-Output $file
