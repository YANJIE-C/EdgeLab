# Launch an isolated, offline-by-default Zotero test library. Never use a personal profile here.
[CmdletBinding()]
param([ValidateRange(23180,23199)][int] $Port=23186,[switch] $Source,[switch] $AnnotationFixture)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$exe=Join-Path $env:ProgramFiles 'Zotero\zotero.exe'
if (-not (Test-Path -LiteralPath $exe)) { throw 'Zotero not found.' }
if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains $Port) { throw 'Test port in use.' }
$base=Join-Path $root ('build.tmp\zotero-'+$Port+'-'+[Guid]::NewGuid().ToString().Substring(0,8))
$profile=Join-Path $base 'profile'
$data=Join-Path $base 'data'
$ext=Join-Path $profile 'extensions'
$null=[IO.Directory]::CreateDirectory($data)
$null=[IO.Directory]::CreateDirectory($ext)
$prefs=[ordered]@{
  # Only this brand-new, unshared test profile loads the developer fixture on startup.
  'extensions.autoDisableScopes'=14
  'extensions.zotero.useDataDir'=$true
  'extensions.zotero.dataDir'=$data
  'extensions.zotero.httpServer.port'=$Port
  'extensions.zotero.httpServer.enabled'=$true
  'extensions.zotero.httpServer.localAPI.enabled'=$true
  'extensions.zotero.sync.autoSync'=$false
  'extensions.zotero.firstRun2'=$false
  'extensions.zotero.firstRunGuidance'=$false
  'extensions.zotero.automaticScraperUpdates'=$false
  'extensions.zotero.sync.reminder.setUp.enabled'=$false
  'extensions.zotero.reportTranslationFailure'=$false
}
$values=foreach($p in $prefs.GetEnumerator()) { 'user_pref("'+$p.Key+'", '+($p.Value | ConvertTo-Json -Compress)+');' }
[IO.File]::WriteAllLines((Join-Path $profile 'user.js'),$values,[Text.UTF8Encoding]::new($false))
$id='edgelab-bridge@edgelab.local'
if ($Source) {
  [IO.File]::WriteAllText((Join-Path $ext $id),(Join-Path $root 'bridge'),[Text.UTF8Encoding]::new($false))
} else {
  $xpi=& (Join-Path $root 'tools\build-bridge.ps1')
  Copy-Item -LiteralPath $xpi -Destination (Join-Path $ext ($id+'.xpi'))
}
if ($AnnotationFixture) {
  node (Join-Path $root 'tests/seed-annotations.mjs') $base $Port
  if ($LASTEXITCODE -ne 0) { throw 'Could not create annotation fixture.' }
}
$p=Start-Process -FilePath $exe -WorkingDirectory $base -ArgumentList @('-no-remote','-profile',('"'+$profile+'"'),'-purgecaches') -WindowStyle Hidden -PassThru
[pscustomobject]@{Path=$base;Port=$Port;PID=$p.Id} | ConvertTo-Json -Compress
