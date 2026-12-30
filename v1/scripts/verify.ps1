#requires -Version 7.0
. "$PSScriptRoot/env.ps1"
$apk='artifacts/android/BoomWithFriend-v1-android-test.apk'
$exe='artifacts/windows/BoomWithFriend-v1-x64-setup.exe'
if(Test-Path $apk){
 java -jar .tools/build/android-15/lib/apksigner.jar verify --verbose --print-certs $apk
 $list=aapt.exe list $apk
 if($list -match '\\' -or !($list -match '^assets/assets/.*\.js$')){throw 'APK 资源路径异常'}
}
if(Test-Path $exe){Get-AuthenticodeSignature $exe | Select-Object Status}
$head='unversioned'
if(Test-Path ../.git){$head=git rev-parse HEAD}
elseif(Test-Path ../SOURCE_COMMIT){$head=(Get-Content ../SOURCE_COMMIT -First 1)}
$files=Get-ChildItem -File -Path $apk,$exe,'artifacts/web/index.html','artifacts/web/assets/*','artifacts/web/licenses.txt','artifacts/server/server.cjs','artifacts/server/node.exe','artifacts/server/package-lock.json' -ErrorAction SilentlyContinue
$files | ForEach-Object {[pscustomobject]@{File=$_.FullName;Bytes=$_.Length;SHA256=(Get-FileHash $_).Hash;Head=$head}} | Export-Csv artifacts/reports/SHA256.csv -NoTypeInformation
Get-Content artifacts/reports/SHA256.csv
