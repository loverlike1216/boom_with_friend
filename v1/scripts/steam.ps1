#requires -Version 7.0
. "$PSScriptRoot/env.ps1"
$stage=Get-Content .cache/candidate-path
$src=(Resolve-Path "$stage/win").Path
if(!$src.StartsWith("$PWD\.cache\candidate-")){throw '未找到本项目候选构建'}
$steam="$PWD/artifacts/steam"
New-Item -ItemType Directory -Force "$steam/content" | Out-Null
Copy-Item "$src/*" "$steam/content" -Recurse -Force
Copy-Item scripts/make-vdf.ps1,docs/steam.md $steam -Force
$files=Get-ChildItem "$steam/content" -Recurse -File
$allow='^(BoomWithFriend\.exe|Microsoft\.Web\.WebView2\.(Core|WinForms)\.dll|WebView2Loader\.dll|LICENSE\.txt|NOTICE\.txt|web/(assets/index-[\w-]+\.(css|js)|index\.html|licenses\.txt))$'
if($files.Count -ne 10){throw "Steam 内容应为 10 文件，实际 $($files.Count)"}
foreach($item in $files){
 $rel=[IO.Path]::GetRelativePath("$steam/content",$item.FullName).Replace('\','/')
 if($rel -notmatch $allow -or $item.LinkType){throw "非客户端资源 $rel"}
 if((Get-FileHash "$src/$rel").Hash -ne (Get-FileHash $item.FullName).Hash){throw "资源不一致 $rel"}
}
$exe=[IO.File]::ReadAllBytes("$steam/content/BoomWithFriend.exe")
if([BitConverter]::ToUInt16($exe,[BitConverter]::ToInt32($exe,60)+4) -ne 0x8664){throw '非 x64 PE'}
if((Get-Content -Raw "$steam/content/web/assets/*.js") -match 'http://(127\.0\.0\.1|192\.168\.|172\.20\.|0\.0\.0\.0)|BEGIN PRIVATE KEY|SMTP_PASS|node:sqlite'){throw '内容检查不通过'}
$test="$PWD/.cache/steam-check-$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory $test | Out-Null
Copy-Item "$steam/content","$steam/make-vdf.ps1" $test -Recurse
& "$test/make-vdf.ps1" -AppId 100000001 -DepotId 100000002
if((Get-Content "$test/app_100000001.vdf" -Raw) -notmatch '"Preview" "1"'){throw '预演标记缺失'}
if((Get-Content "$test/depot_100000002.vdf" -Raw) -notmatch '"Recursive" "1"'){throw '递归映射缺失'}
$files | ForEach-Object { [pscustomobject]@{Path=[IO.Path]::GetRelativePath($steam,$_.FullName);Bytes=$_.Length;SHA256=(Get-FileHash $_).Hash}} | Export-Csv "$steam/content-manifest.csv" -NoTypeInformation
Write-Output 'PASS Steam 本地目录、白名单、文件摘要、Windows x64 和模板预演。临时数字仅作语法测试。'
