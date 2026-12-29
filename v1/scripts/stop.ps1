#requires -Version 7.0
param([int]$Port=3210)
$ErrorActionPreference='Stop'
$dir=if(Test-Path "$PSScriptRoot/server.cjs"){$PSScriptRoot}else{(Resolve-Path "$PSScriptRoot/../artifacts/server").Path}
$owner=Get-NetTCPConnection -State Listen -LocalPort $Port | Select-Object -First 1 -ExpandProperty OwningProcess
$p=Get-Process -Id $owner
if($p.Path -ne (Resolve-Path "$dir/node.exe").Path){throw '进程不匹配，未停止任何程序'}
Stop-Process -InputObject $p
$p.WaitForExit()
Write-Output "已停止本项目端口 $Port"
