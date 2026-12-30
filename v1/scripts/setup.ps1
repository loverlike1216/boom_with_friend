#requires -Version 7.0
param([switch]$WebOnly)
. "$PSScriptRoot/env.ps1"
if([int](node -p 'process.versions.node.split(".")[0]') -lt 24){throw '需 Node.js 24 或更高版本'}
npm ci --no-audit --no-fund
if($WebOnly){return}
New-Item -ItemType Directory -Force .tools | Out-Null
function Install-LocalTool([string]$name,[string]$url,[string]$sha){
 $zip="$PWD/.tools/$name.zip"
 if(!(Test-Path $zip)){curl.exe --retry 2 -fLsS $url -o $zip}
 if((Get-FileHash $zip).Hash -ne $sha){throw "$name 校验不一致。请核对供应方版本与校验值。"}
 if(!(Test-Path ".tools/$name")){
 New-Item -ItemType Directory ".tools/$name" | Out-Null
 tar.exe -xf $zip -C ".tools/$name"
 }
}
Install-LocalTool jdk 'https://aka.ms/download-jdk/microsoft-jdk-17-windows-x64.zip' '364901796B376C427B4A0FF1CAEBC7ED37C0B055D6A1846B2E2258FC3B166683'
Install-LocalTool build 'https://dl.google.com/android/repository/build-tools_r35_windows.zip' '5753C679A1B90BCF6FBC9945A2CE39DFB9E74F1DF0831A1E1866AE5B594326F0'
Install-LocalTool platform 'https://dl.google.com/android/repository/platform-35_r02.zip' '0988CACAD01B38A18A47BAC14A0695F246BC76C1B06C0EEB8EB0DC825AB0C8E0'
Install-LocalTool adb 'https://dl.google.com/android/repository/platform-tools-latest-windows.zip' '89D108360A3BF2924D3BEA837239EDACCC22FD6FF5BEFD3787C4348A9FE4F09D'
Install-LocalTool nsis 'https://github.com/electron-userland/electron-builder-binaries/releases/download/nsis-3.0.4.1/nsis-3.0.4.1.7z' '9877DF902530F96357D13A7A31AE2B9DF67F48B11FFC9A1700A7C961574EC5FA'
Install-LocalTool wv 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3351.48/microsoft.web.webview2.1.0.3351.48.nupkg' 'AD98E9D951361E62B6EDC137273EC1787242C5C28539C1A101F98A1E07D060F9'
