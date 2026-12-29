#requires -Version 7.0
param([switch]$SkipNative)
. "$PSScriptRoot/env.ps1"
npm run build
node scripts/licenses.mjs
$dir="$PWD/artifacts/server"
if(Get-Process node -ErrorAction SilentlyContinue | Where-Object Path -eq "$dir\node.exe"){throw '请先停止交付目录中的服务，再重新构建'}
Copy-Item apps/client/dist/* artifacts/web -Recurse -Force
New-Item -Force -ItemType Directory "$dir/web" | Out-Null
Copy-Item apps/client/dist/* "$dir/web" -Recurse -Force
Copy-Item apps/server/dist/server.cjs,scripts/start.ps1,scripts/stop.ps1,package.json,package-lock.json $dir -Force
Copy-Item (Get-Command node.exe).Source "$dir/node.exe" -Force
$ver=node -v
if(!(Test-Path ".cache/node-license-$ver.txt")){curl.exe -fLsS --retry 2 "https://raw.githubusercontent.com/nodejs/node/$ver/LICENSE" -o ".cache/node-license-$ver.txt"}
Copy-Item ".cache/node-license-$ver.txt" "$dir/NODE-LICENSE.txt"
Push-Location $dir
try{npm ci --omit=dev --ignore-scripts --workspaces=false --no-fund --no-audit}finally{Pop-Location}
if(!$SkipNative){node scripts/art.mjs; & "$PSScriptRoot/native.ps1"}
& "$PSScriptRoot/verify.ps1"
