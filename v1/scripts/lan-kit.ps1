#requires -Version 7.0
. "$PSScriptRoot/env.ps1"
if(!(Test-Path ../.git) -or (git -C .. status --porcelain)){throw '请从已核对的干净 Git 工作树构建'}
$source=git rev-parse HEAD
$label="BoomWithFriend-v1-LAN-$($source.Substring(0,7))"
$root=$PWD.Path
$dest="$root/artifacts/lan/$label"
$stage="$root/.cache/lan-build-$([guid]::NewGuid().ToString('N').Substring(0,8))"
if((Test-Path $dest) -or (Test-Path "$dest.zip")){throw '此提交已有本地归档，请保留原件'}
New-Item -ItemType Directory $stage | Out-Null
git -C .. archive --format=zip --output="$stage/tree.zip" HEAD
[IO.Compression.ZipFile]::ExtractToDirectory("$stage/tree.zip",$stage)
$source | Set-Content "$stage/SOURCE_COMMIT"
New-Item -ItemType Directory "$stage/v1/.tools","$stage/v1/.cache" | Out-Null
foreach($tool in @('platform','jdk','build','adb','nsis','wv')){Copy-Item ".tools/$tool.zip" "$stage/v1/.tools"}
$ver=node -v
if(Test-Path ".cache/node-license-$ver.txt"){Copy-Item ".cache/node-license-$ver.txt" "$stage/v1/.cache"}
$env:VITE_PUBLIC_ORIGIN=''
$env:PUBLIC_ORIGIN=''
$env:REQUIRE_PUBLIC=''
$env:TRUST_PROXY=''
$env:npm_config_prefer_offline='true'
# Reuse the existing project test certificate without copying private files into the archive.
if((Test-Path .cache/test.jks) -or (Test-Path .cache/sign.local)){$env:BOOM_LAN_TEST_SIGN_DIR="$root/.cache"}
else{throw '请先在 v1 运行 scripts/build.ps1 初始化本地测试签名'}
Push-Location "$stage/v1"
try{
  pwsh -NoProfile -File scripts/setup.ps1
  pwsh -NoProfile -File scripts/build.ps1
}finally{Pop-Location}
New-Item -ItemType Directory $dest | Out-Null
foreach($part in @('windows','android','server')){Copy-Item "$stage/v1/artifacts/$part" $dest -Recurse}
Copy-Item "$stage/v1/scripts/lan.cjs" "$dest/server"
Copy-Item "$stage/SOURCE_COMMIT" $dest
Get-Content -Raw "$stage/v1/docs/lan.txt" | Set-Content -LiteralPath "$dest/先看这里.txt" -Encoding utf8BOM
function Write-LaunchFile([string]$name,[string]$options){
  $lines=@('@echo off','setlocal','chcp 65001 >nul','title Boom With Friend - LAN','pushd "%~dp0server" || (echo Extract the entire ZIP first. & pause & exit /b 1)',".\node.exe lan.cjs $options",'if errorlevel 1 pause','popd','endlocal')
  $lines|Set-Content -LiteralPath "$dest/$name.cmd" -Encoding ascii
}
Write-LaunchFile '启动局域网' ''
Write-LaunchFile '同机双人' '--solo'
$items=Get-ChildItem -File -Recurse -Force $dest
$rows=foreach($item in $items){
  $rel=[IO.Path]::GetRelativePath($dest,$item.FullName).Replace('\','/')
  if($item.LinkType -or $rel -match '\.(jks|db|sqlite|pfx|pem|key|local|log|env)$|(^|/)(data|private|\.cache|\.tools)/'){throw "不应归档 $rel"}
  [pscustomobject]@{Path=$rel;Bytes=$item.Length;SHA256=(Get-FileHash -LiteralPath $item.FullName).Hash}
}
$rows | Export-Csv "$dest/manifest.csv" -NoTypeInformation
[IO.Compression.ZipFile]::CreateFromDirectory($dest,"$dest.zip")
[IO.Compression.ZipFile]::ExtractToDirectory("$dest.zip","$stage/复验 01")
foreach($row in Import-Csv "$stage/复验 01/manifest.csv"){
  if((Get-FileHash -LiteralPath "$stage/复验 01/$($row.Path)").Hash -ne $row.SHA256){throw "解压错误 $($row.Path)"}
}
(Get-FileHash "$dest.zip").Hash | Set-Content "$dest.zip.sha256" -Encoding ascii
"$dest.zip" | Set-Content .cache/lan-zip
$stage | Set-Content .cache/lan-stage
Get-ChildItem -File "$dest.zip","$dest/windows/*.exe","$dest/android/*.apk","$dest/server/server.cjs","$dest/server/web/index.html" | ForEach-Object {
  [pscustomobject]@{File=$_.FullName;Bytes=$_.Length;SHA256=(Get-FileHash $_).Hash;Head=$source}
} | Export-Csv "$dest.files.csv" -NoTypeInformation
Write-Output "PASS $($items.Count) files, $dest.zip"
Get-Content "$dest.zip.sha256"
