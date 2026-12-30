#requires -Version 7.0
. "$PSScriptRoot/env.ps1"
if(!(Test-Path ../.git) -or (git -C .. status --porcelain)){throw '先确认源码工作树干净'}
$head=git rev-parse HEAD
$file="$PWD/artifacts/public/BoomWithFriend-v1-public-$($head.Substring(0,7)).zip"
if(Test-Path $file){throw '该提交的交付包已存在'}
$work="$PWD/.cache/kit-$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory "$work/kit/reports","$work/kit/steam","$work/kit/server" | Out-Null
git -C .. archive --format=zip --output="$work/server.zip" HEAD:v1 -- Dockerfile .dockerignore package.json package-lock.json tsconfig.json apps packages scripts/licenses.mjs deploy/Caddyfile deploy/compose.yaml deploy/public.env.example deploy/aliyun-init.sh
[IO.Compression.ZipFile]::ExtractToDirectory("$work/server.zip","$work/kit/server")
git -C .. archive --format=zip --output="$work/kit/source.zip" HEAD
$head | Set-Content "$work/kit/SOURCE_COMMIT"
node tests/guide.mjs
Copy-Item docs/aliyun.html,artifacts/public/BoomWithFriend-aliyun.pdf "$work/kit"
Copy-Item docs/public.md "$work/kit/公网开通说明.md"
Copy-Item docs/steam.md,scripts/make-vdf.ps1,artifacts/public/BoomWithFriend-gameplay.mp4 "$work/kit/steam"
Copy-Item artifacts/steam/art "$work/kit/steam" -Recurse
Copy-Item artifacts/public/footage "$work/kit/steam/screens" -Recurse
Copy-Item docs/public-validation.md "$work/kit/reports"
Copy-Item artifacts/public/public-register.png,artifacts/public/public-invite.png,artifacts/public/film-review.jpg "$work/kit/reports"
$items=Get-ChildItem "$work/kit" -Recurse -File -Force
foreach($f in $items){
  $rel=[IO.Path]::GetRelativePath("$work/kit",$f.FullName).Replace('\','/')
  if($rel -match '\.(local|key|pem|jks|keystore|pfx|db|sqlite|apk|exe|env|log)$|(^|/)(private|node_modules|data|\.cache)/' -or $f.LinkType){throw "发现非交付内容 $rel"}
}
$items | ForEach-Object {
  [pscustomobject]@{Path=[IO.Path]::GetRelativePath("$work/kit",$_.FullName).Replace('\','/');Bytes=$_.Length;SHA256=(Get-FileHash $_).Hash}
} | Export-Csv "$work/kit/manifest.csv" -NoTypeInformation
[IO.Compression.ZipFile]::CreateFromDirectory("$work/kit",$file)
[IO.Compression.ZipFile]::ExtractToDirectory($file,"$work/unpacked")
foreach($row in Import-Csv "$work/unpacked/manifest.csv"){
  if((Get-FileHash -LiteralPath "$work/unpacked/$($row.Path)").Hash -ne $row.SHA256){throw "摘要错误 $($row.Path)"}
}
if(!(Test-Path "$work/unpacked/server/deploy/compose.yaml")){throw '服务配置未归档'}
$serverFile=$file.Replace('-public-', '-server-')
if(Test-Path $serverFile){throw '同一版本的服务端归档已存在'}
Copy-Item -LiteralPath "$work/server.zip" -Destination $serverFile
(Get-FileHash $serverFile).Hash | Set-Content "$serverFile.sha256" -Encoding ascii
"$work/unpacked" | Set-Content .cache/public-kit-path
(Get-FileHash $file).Hash | Set-Content "$file.sha256" -Encoding ascii
Write-Output "PASS $($items.Count) files, $file"
Get-Content "$file.sha256"
