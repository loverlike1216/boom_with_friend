#requires -Version 7.0
[CmdletBinding(DefaultParameterSetName='Release')]
param([Parameter(Mandatory,ParameterSetName='Release')][string]$Origin,
      [Parameter(Mandatory,ParameterSetName='Rehearsal')][switch]$Rehearsal)
. "$PSScriptRoot/env.ps1"
# Never modify the LAN packages. Build from a clean, pinned tree in a private staging directory.
if($Rehearsal){$Origin='https://game.boom.test:39443'}else{node scripts/check-public.mjs $Origin}
if(!(Test-Path ../.git) -or (git -C .. status --porcelain)){throw '请先核对并提交源码工作树'}
$head=git rev-parse HEAD
$label=Get-Date -Format yyyyMMdd-HHmmss
$stage="$PWD/.cache/public-$label"
$dest=if($Rehearsal){"$stage/fixture-only"}else{"$PWD/artifacts/public/client-$label"}
New-Item -ItemType Directory $stage | Out-Null
git -C .. archive --format=zip --output="$stage/tree.zip" HEAD
[IO.Compression.ZipFile]::ExtractToDirectory("$stage/tree.zip",$stage)
$head | Set-Content "$stage/SOURCE_COMMIT"
New-Item -ItemType Directory "$stage/v1/.tools","$stage/v1/.cache" | Out-Null
foreach($tool in @('platform','jdk','build','adb','nsis','wv')){Copy-Item ".tools/$tool.zip" "$stage/v1/.tools"}
$previous=$env:VITE_PUBLIC_ORIGIN
try{
  $env:VITE_PUBLIC_ORIGIN=$Origin
  Push-Location "$stage/v1"
  try{
    pwsh -NoProfile -File scripts/setup.ps1
    pwsh -NoProfile -File scripts/build.ps1
    pwsh -NoProfile -File scripts/steam.ps1
    $js=Get-Content -Raw artifacts/steam/content/web/assets/*.js
    if(!$js.Contains($Origin)){throw '正式地址未写入 Windows 客户端'}
    [IO.Compression.ZipFile]::ExtractToDirectory((Get-Item artifacts/android/*.apk).FullName,"$stage/apk")
    if(!(Get-Content -Raw "$stage/apk/assets/assets/*.js").Contains($Origin)){throw '正式地址未写入 Android 客户端'}
    New-Item -ItemType Directory $dest | Out-Null
    Copy-Item artifacts/android,artifacts/windows,artifacts/steam $dest -Recurse
    Copy-Item ../SOURCE_COMMIT $dest
    $Origin | Set-Content "$dest/ORIGIN.txt"
    $items=Get-ChildItem $dest -File -Recurse
    $items | ForEach-Object {
      [pscustomobject]@{Path=[IO.Path]::GetRelativePath($dest,$_.FullName);Bytes=$_.Length;SHA256=(Get-FileHash $_).Hash}
    } | Export-Csv "$dest/manifest.csv" -NoTypeInformation
    [IO.Compression.ZipFile]::CreateFromDirectory($dest,"$dest.zip")
    [IO.Compression.ZipFile]::ExtractToDirectory("$dest.zip","$stage/check")
    foreach($entry in Import-Csv "$stage/check/manifest.csv"){
      if((Get-FileHash -LiteralPath "$stage/check/$($entry.Path)").Hash -ne $entry.SHA256){throw '解压校验失败'}
    }
    if($Rehearsal){Write-Output 'PASS 离线构建演练。仅在缓存中检查安装包、Steam 内容与正式地址绑定，不用于分发。';return}
    Write-Output "本地候选包 $dest.zip。APK 为独立测试签名。未发布、未上传。"
  }finally{Pop-Location}
}finally{$env:VITE_PUBLIC_ORIGIN=$previous}
