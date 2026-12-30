#requires -Version 7.0
param([string]$Label='v1')
. "$PSScriptRoot/env.ps1"
if($Label -notmatch '^[a-zA-Z0-9_-]+$'){throw '文件标记不合法'}
$dir="$PWD/artifacts/delivery"
$work="$PWD/.cache/delivery-$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory -Force $dir,"$work/android","$work/windows","$work/reports" | Out-Null
Copy-Item artifacts/android/BoomWithFriend-v1-android-test.apk "$work/android"
Copy-Item artifacts/windows/BoomWithFriend-v1-x64-setup.exe "$work/windows"
foreach($item in @('web','server','steam')){
 $src=Get-Item "artifacts/$item"
 if($src.LinkType -or (Get-ChildItem $src -Recurse -Force -Attributes ReparsePoint)){throw "打包目录中包含链接 $item"}
 if($item -eq 'server'){
   New-Item -ItemType Directory "$work/server" | Out-Null
   foreach($entry in @('node.exe','server.cjs','NODE-LICENSE.txt','package.json','package-lock.json','web','node_modules','start.ps1','stop.ps1')){
     Copy-Item "$src/$entry" "$work/server" -Recurse
   }
 }elseif($item -eq 'steam'){
   New-Item -ItemType Directory "$work/steam" | Out-Null
   foreach($entry in @('content','content-manifest.csv','make-vdf.ps1','steam.md','art','screens')){Copy-Item "$src/$entry" "$work/steam" -Recurse}
 }else{Copy-Item $src $work -Recurse}
}
Copy-Item docs $work -Recurse
Copy-Item docs/play.md "$work/开始游戏.md"
Copy-Item ../README.md "$work/README.md"
(Get-Content "$work/README.md" -Raw).Replace('(v1/docs/','(docs/').Replace('(quality-gate.md)','(reports/quality-gate.md)') | Set-Content "$work/README.md" -Encoding utf8
foreach($doc in @('quality-gate.md','issue.md')){
 (Get-Content "../$doc" -Raw).Replace('(v1/docs/','(../docs/') | Set-Content "$work/reports/$doc" -Encoding utf8
}
if(Test-Path artifacts/reports/six){Copy-Item artifacts/reports/six "$work/reports" -Recurse}
foreach($pattern in @('desktop-*.png','phone-*.png','view-*.png','final-android-*.png','droid-*.png','samples.png','lobby.png','release-summary.md','regression.log','levels-long.log','accounts-check.log','steam-final.log','repro-test.log','repro-compare.log','six.log','mail.log','combined-regression.log','uninstall.log','final-mixed-web.log')){
 Get-ChildItem "artifacts/reports/$pattern" -File -ErrorAction SilentlyContinue | Copy-Item -Destination "$work/reports"
}
if(Test-Path ../.git){
 if(git -C .. status --porcelain){throw '请先检查并提交工作区，保证源码归档对应当前改动'}
 git -C .. archive --format=zip --output="$work/source.zip" HEAD
 git -C .. rev-parse HEAD | Set-Content "$work/SOURCE_COMMIT"
}else{throw '完整交付需要在 Git 工作树内生成，以便附上精确的源码归档'}
$files=Get-ChildItem "$work" -File -Recurse -Force
foreach($f in $files){
 $rel=[IO.Path]::GetRelativePath($work,$f.FullName).Replace('\','/')
 if($rel -match '(?i)(\.jks$|\.keystore$|\.local$|\.pfx$|\.sqlite|\.db$|(^|/)\.env($|\.)|(^|/)\.git/|^server/data/|(^|/)(adbkey|\.cache|\.tools)/)'){throw "禁止打包 $rel"}
}
$files | Sort-Object FullName | ForEach-Object {[pscustomobject]@{Path=[IO.Path]::GetRelativePath($work,$_.FullName);Bytes=$_.Length;SHA256=(Get-FileHash $_).Hash}} | Export-Csv "$work/manifest.csv" -NoTypeInformation
$archives=@("$dir/BoomWithFriend-$Label-full.zip","$dir/BoomWithFriend-$Label-SteamPipe.zip")
foreach($dst in $archives){if(Test-Path $dst){throw "已存在 $dst，请通过 -Label 选择新文件名"}}
[IO.Compression.ZipFile]::CreateFromDirectory($work,$archives[0])
[IO.Compression.ZipFile]::CreateFromDirectory("$work/steam",$archives[1])
Get-Item $archives | ForEach-Object {[pscustomobject]@{Path=$_.FullName;Bytes=$_.Length;SHA256=(Get-FileHash $_).Hash}} | Export-Csv "$dir/SHA256-$Label.csv" -NoTypeInformation
Get-Content "$dir/SHA256-$Label.csv"
