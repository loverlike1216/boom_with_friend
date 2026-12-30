#requires -Version 7.0
param([string]$Label='v1')
. "$PSScriptRoot/env.ps1"
if($Label -notmatch '^[a-zA-Z0-9_-]+$'){throw '文件标记不合法'}
$dir="$PWD/artifacts/delivery"
$work="$PWD/.cache/relocated-$([guid]::NewGuid().ToString('N'))"
foreach($row in Import-Csv "$dir/SHA256-$Label.csv"){
 $actual=Get-Item -LiteralPath "$dir/$([IO.Path]::GetFileName($row.Path))"
 if($actual.Length -ne $row.Bytes -or (Get-FileHash $actual).Hash -ne $row.SHA256){throw '外层摘要不符'}
}
[IO.Compression.ZipFile]::ExtractToDirectory("$dir/BoomWithFriend-$Label-full.zip","$work/full")
[IO.Compression.ZipFile]::ExtractToDirectory("$dir/BoomWithFriend-$Label-SteamPipe.zip","$work/pipe")
$rows=Import-Csv "$work/full/manifest.csv"
$all=Get-ChildItem "$work/full" -File -Recurse -Force
if($all.Count -ne $rows.Count+1){throw '文件数与清单不一致'}
foreach($row in $rows){
 $actual=Get-Item -LiteralPath "$work/full/$($row.Path)"
 if($actual.Length -ne $row.Bytes -or (Get-FileHash $actual).Hash -ne $row.SHA256){throw "摘要不符 $($row.Path)"}
}
$steam=Get-ChildItem "$work/pipe" -File -Recurse -Force
if($steam.Count -ne (Get-ChildItem "$work/full/steam" -File -Recurse -Force).Count){throw 'Steam 包文件数量不符'}
foreach($f in $steam){
 $rel=[IO.Path]::GetRelativePath("$work/pipe",$f.FullName)
 if((Get-FileHash "$work/full/steam/$rel").Hash -ne (Get-FileHash $f).Hash){throw "Steam 资源异常 $rel"}
}
[IO.Compression.ZipFile]::ExtractToDirectory("$work/full/source.zip","$work/source")
$src=Get-ChildItem "$work/source" -File -Recurse -Force
foreach($f in $src){
 $rel=[IO.Path]::GetRelativePath("$work/source",$f.FullName).Replace('\','/')
 if($rel -match '(^|/)(md|node_modules|data|artifacts|\.cache|\.tools|\.git)/|\.(jks|local|env|sqlite|apk|exe|pfx|zip|log)$'){throw "源码归档内容异常 $rel"}
}
$head=(Get-Content "$work/full/SOURCE_COMMIT" -First 1)
$expected=git -C .. -c core.quotepath=false ls-tree --full-tree -r --name-only HEAD
$actualPaths=$src | ForEach-Object { [IO.Path]::GetRelativePath("$work/source",$_.FullName).Replace('\','/') }
if($head -ne (git rev-parse HEAD) -or (Compare-Object $expected $actualPaths -CaseSensitive)){throw '归档与当前提交不符'}
foreach($target in @('web/index.html','server/server.cjs','android/BoomWithFriend-v1-android-test.apk','windows/BoomWithFriend-v1-x64-setup.exe')){
 if((Get-FileHash "$work/full/$target").Hash -ne (Get-FileHash "artifacts/$target").Hash){throw "候选版本不符 $target"}
}
"$work/full" | Set-Content ".cache/checked-$Label"
Write-Output "PASS $($rows.Count) items, $($steam.Count) Steam files, $($src.Count) sources at $head"
