#requires -Version 7.0
[CmdletBinding()]
param(
 [Parameter(Mandatory)][ValidateRange(1,4294967295)][long]$AppId,
 [Parameter(Mandatory)][ValidateRange(1,4294967295)][long]$DepotId,
 [switch]$PrepareUpload
)
$ErrorActionPreference='Stop'
$dir=$PSScriptRoot
if(!(Test-Path "$dir/content/BoomWithFriend.exe")){throw '请在 Steam 交付目录运行，缺少启动文件'}
$preview=if($PrepareUpload){'0'}else{'1'}
@"
"AppBuild"
{
    "AppID" "$AppId"
    "Desc" "Boom With Friend v1 Windows x64"
    "ContentRoot" "./content"
    "BuildOutput" "./output"
    "Preview" "$preview"
    "Depots"
    {
        "$DepotId" "depot_$DepotId.vdf"
    }
}
"@ | Set-Content "$dir/app_$AppId.vdf" -Encoding ascii
@"
"DepotBuild"
{
    "DepotID" "$DepotId"
    "FileMapping"
    {
        "LocalPath" "*"
        "DepotPath" "."
        "Recursive" "1"
    }
}
"@ | Set-Content "$dir/depot_$DepotId.vdf" -Encoding ascii
Write-Output "已生成 app_$AppId.vdf 和 depot_$DepotId.vdf，Preview=$preview。未调用 SteamCMD。"
