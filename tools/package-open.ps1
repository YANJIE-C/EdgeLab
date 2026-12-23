# Assemble an unlicensed review snapshot only. No remote publication or user data.
[CmdletBinding()]
param([switch]$Test, [switch]$Offline)

$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$spec=Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json
$version=$spec.version
if($version -notmatch '^\d+\.\d+\.\d+$'){throw 'Check the package version.'}
$source=node (Join-Path $root 'tools/open-kit.mjs')
if($LASTEXITCODE -ne 0){throw 'Candidate assembly failed.'}
$source=[IO.Path]::GetFullPath($source)
$parent=Join-Path $root 'build.tmp'
if([IO.Path]::GetDirectoryName($source) -ne $parent){throw 'Unexpected source path.'}
$zip="$source.zip"
$smoke="$source-smoke"
[IO.Compression.ZipFile]::CreateFromDirectory($source,$zip)
[IO.Compression.ZipFile]::ExtractToDirectory($zip,$smoke)
Push-Location -LiteralPath $smoke
try{
  $entries=Get-Content -LiteralPath 'SHA256SUMS'
  if(@(Get-ChildItem -Recurse -File -Force).Count -ne $entries.Count+1){throw 'File count mismatch.'}
  foreach($line in $entries){
    $hash,$entry=$line -split '  ',2
    if($entry -notmatch '^[A-Za-z0-9._/-]+$' -or $entry.Contains('..') -or $entry.StartsWith('/')){throw 'Unsafe path.'}
    if((Get-FileHash -LiteralPath $entry).Hash -ne $hash){throw "Bad hash for $entry"}
  }
  Write-Output ($entries.Count.ToString()+' verified source files and SHA256SUMS')
  if($Test){
    $options=@('install','--frozen-lockfile','--ignore-scripts','--reporter=append-only')
    if($Offline){$options+='--offline'}
    & pnpm @options
    if($LASTEXITCODE -ne 0){throw 'Fresh installation failed.'}
    pnpm run build
    if($LASTEXITCODE -ne 0){throw 'Build failed.'}
    pnpm run lint
    if($LASTEXITCODE -ne 0){throw 'Static checks failed.'}
    pnpm test
    if($LASTEXITCODE -ne 0){throw 'Server tests failed.'}
    node (Join-Path $root 'tests/open-ui.mjs') $smoke
    if($LASTEXITCODE -ne 0){throw 'Browser check failed.'}
  }
}finally{Pop-Location}
$dest=Join-Path $root '.local/releases'
$null=[IO.Directory]::CreateDirectory($dest)
$name='EdgeLab-Open-'+$version+'-preview'
$file=Join-Path $dest ($name+'.zip')
if(Test-Path -LiteralPath $file){$file=Join-Path $dest ($name+'-'+(Get-Date -Format 'yyyyMMdd-HHmmss-fff')+'.zip')}
[IO.File]::Copy($zip,$file,$false)
if((Get-FileHash -LiteralPath $zip).Hash -ne (Get-FileHash -LiteralPath $file).Hash){throw 'Copy failed.'}
Write-Output ('SHA256 '+(Get-FileHash -LiteralPath $file).Hash)
Write-Output $file
