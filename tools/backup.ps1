[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
if ($env:EDGELAB_HOME) {
  $homeDir = [IO.Path]::GetFullPath($env:EDGELAB_HOME)
  $practice = Join-Path $homeDir 'practice'
} else {
  $homeDir = Join-Path $root '.local'
  $practice = Join-Path $root 'practice'
}
$dir = Join-Path $homeDir 'backups'
$null = [IO.Directory]::CreateDirectory($dir)
$file = Join-Path $dir ('EdgeLab-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '.zip')
$files = [ordered]@{}
function Register-EdgeLabFile([string] $path, [string] $as) {
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { return }
  $info = Get-Item -LiteralPath $path
  if ($info.Attributes -band [IO.FileAttributes]::ReparsePoint) { return }
  $files[$as] = $info.FullName
}
function Register-EdgeLabFolder([string] $path, [string] $as, [string] $filter) {
  if (-not (Test-Path -LiteralPath $path -PathType Container)) { return }
  if ((Get-Item -LiteralPath $path).Attributes -band [IO.FileAttributes]::ReparsePoint) { return }
  foreach ($entry in (Get-ChildItem -LiteralPath $path -File -Filter $filter)) {
    Register-EdgeLabFile $entry.FullName ($as + '/' + $entry.Name)
  }
}
$folders = [Collections.Generic.List[string]]::new()
function Register-EdgeLabTree([string]$path,[string]$as,[string]$kind) {
  if (-not (Test-Path -LiteralPath $path -PathType Container)) { return }
  if ((Get-Item -LiteralPath $path).Attributes -band [IO.FileAttributes]::ReparsePoint) { return }
  $folders.Add($as+'/')
  foreach ($f in (Get-ChildItem -LiteralPath $path)) {
    if ($f.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
    if ($f.Name.StartsWith('.')) { continue }
    if ($f.PSIsContainer) {
      Register-EdgeLabTree $f.FullName ($as+'/'+$f.Name) $kind
    } elseif (($kind -eq 'code' -and $f.Name -match '\.(cpp|c|cc|cxx|h|hh|hpp|cu|cuh|py|js|ts|rs|go|java|json|md|txt|yaml|yml|cmake)$') -or
        ($kind -eq 'versions' -and $f.Name -match '^\d{13}-[a-f0-9]{24}\.json$') -or
        ($kind -eq 'trash' -and $f.Name -notmatch '\.tmp$')) {
      Register-EdgeLabFile $f.FullName ($as+'/'+$f.Name)
    }
  }
}
Register-EdgeLabTree (Join-Path $practice '我的代码') 'practice/我的代码' 'code'
Register-EdgeLabTree (Join-Path $homeDir 'code-versions') '.local/code-versions' 'versions'
Register-EdgeLabTree (Join-Path $homeDir 'code-trash') '.local/code-trash' 'trash'
Register-EdgeLabFolder (Join-Path $homeDir 'documents') '.local/documents' '*.pdf'
Register-EdgeLabFolder $practice 'practice' '*.cpp'
Register-EdgeLabFolder (Join-Path $practice 'review') 'practice/review' '*.cpp'
foreach ($name in @('scaffold-v1.json','scaffold-v1.json.bak','training-edge30-v1.json','training-edge30-v1.json.bak','progress.json', 'progress.json.bak','mentor-library.json','mentor-library.json.bak','mentor-native.json','mentor-native.json.bak','library.json','library.json.bak', '学习记录.md')) {
  Register-EdgeLabFile (Join-Path $homeDir $name) ('.local/' + $name)
}
foreach ($name in @('courses', 'checks', 'measurements')) {
  Register-EdgeLabFolder (Join-Path $homeDir $name) ('.local/' + $name) '*.json'
}
$history = Join-Path $homeDir 'history'
if (Test-Path -LiteralPath $history -PathType Container) {
  foreach ($folder in (Get-ChildItem -LiteralPath $history -Directory)) {
    Register-EdgeLabFolder $folder.FullName ('.local/history/' + $folder.Name) '*.cpp'
  }
}
if ($files.Count -eq 0) { throw '还没有练习文件可以备份。' }
$zip = [IO.Compression.ZipFile]::Open($file,[IO.Compression.ZipArchiveMode]::Create)
try {
  foreach ($folderName in $folders) { $null = $zip.CreateEntry($folderName) }
  foreach ($entry in $files.GetEnumerator()) {
    $null = [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$entry.Value,$entry.Key)
  }
} finally { $zip.Dispose() }
$check = [IO.Compression.ZipFile]::OpenRead($file)
try {
  if ($check.Entries.Count -ne ($files.Count + $folders.Count)) { throw '备份校验失败。' }
} finally { $check.Dispose() }
Write-Output $file
