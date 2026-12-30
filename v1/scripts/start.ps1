#requires -Version 7.0
param([switch]$Lan,[int]$Port=3210)
$ErrorActionPreference='Stop'
$dir=if(Test-Path "$PSScriptRoot/server.cjs"){$PSScriptRoot}else{(Resolve-Path "$PSScriptRoot/../artifacts/server").Path}
Set-Location $dir
if($Port -lt 1 -or $Port -gt 65535){throw '端口号无效'}
if($env:PUBLIC_ORIGIN -and $Lan){throw '公网模式请将反向代理接到回环端口'}
$env:HOST=if($Lan){'0.0.0.0'}else{'127.0.0.1'}
$env:PORT=$Port
$env:WEB_DIR="$dir/web"
if(!$env:DB_FILE){$env:DB_FILE="$dir/data/players.sqlite"}
Write-Output "本机 http://127.0.0.1:$Port"
if($Lan){
 Get-NetIPAddress -AddressFamily IPv4 | Where-Object {$_.IPAddress -match '^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)' -and $_.AddressState -eq 'Preferred'} | ForEach-Object {Write-Output "局域网 $($_.InterfaceAlias) http://$($_.IPAddress):$Port"}
 Write-Warning '仅限可信局域网，使用专用测试密码。程序不修改防火墙。'
}
Write-Output '请保持窗口打开，按 Ctrl+C 停止。'
& "$dir/node.exe" server.cjs
exit $LASTEXITCODE
