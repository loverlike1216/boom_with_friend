#requires -Version 7.0
param([switch]$Soak,[int]$Port=39154)
. "$PSScriptRoot/env.ps1"
$log="$PWD/artifacts/reports"
$run=Get-Date -Format yyyyMMdd-HHmmss
npm test 2>&1 | Tee-Object "$log/rules-$run.log"
npm run build 2>&1 | Tee-Object "$log/build-$run.log"
if(Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue){throw '测试端口已占用'}
node --import tsx tests/mail.mjs 2>&1 | Tee-Object "$log/mail-$run.log"
$env:TEST_PORT=$Port+1
node tests/accounts.mjs 2>&1 | Tee-Object "$log/accounts-$run.log"
$env:PORT=$Port
$env:HOST='127.0.0.1'
$env:URL="http://127.0.0.1:$Port"
$env:DB_FILE="$PWD/.cache/test-$run.sqlite"
$env:PUBLIC_ORIGIN=''
$env:WEB_DIR="$PWD/apps/client/dist"
$server=Start-Process node -ArgumentList 'apps/server/dist/server.cjs' -WindowStyle Hidden -PassThru -RedirectStandardError "$log/server-$run.err" -RedirectStandardOutput "$log/server-$run.log"
try{
 Start-Sleep 1
 if($server.HasExited -or (Invoke-RestMethod "$env:URL/health" -NoProxy) -ne 'boom-v1'){throw '测试服务未就绪'}
 foreach($t in @('ui','party','network')){
 node "tests/$t.mjs" 2>&1 | Tee-Object "$log/$t-$run.log"
 }
 if($Soak){node tests/soak.mjs 2>&1 | Tee-Object "$log/soak-$run.log"}
}finally{if(!$server.HasExited){Stop-Process -InputObject $server}}
