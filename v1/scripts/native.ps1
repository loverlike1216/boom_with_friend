param([switch]$Probe)
. "$PSScriptRoot/env.ps1"
$base=if($Probe){'probe'}else{'candidate'}
$stage="$PWD/.cache/$base-$([guid]::NewGuid().ToString('N').Substring(0,8))"
$web=if($Probe){'.cache/probe-web'}else{'apps/client/dist'}
$win="$stage\win"
if(!(Test-Path .cache/boom.ico)){node scripts/art.mjs}
New-Item -ItemType Directory $win,"$stage/classes",$stage/dex | Out-Null
Copy-Item -Recurse $web "$win/web"
Copy-Item .tools/wv/lib/net462/Microsoft.Web.WebView2.Core.dll,.tools/wv/lib/net462/Microsoft.Web.WebView2.WinForms.dll,.tools/wv/runtimes/win-x64/native/WebView2Loader.dll,.tools/wv/LICENSE.txt,.tools/wv/NOTICE.txt $win
& "$env:windir/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /codepage:65001 /target:winexe /platform:x64 "/win32icon:$PWD\.cache\boom.ico" "/out:$win/BoomWithFriend.exe" "/reference:$win/Microsoft.Web.WebView2.Core.dll" "/reference:$win/Microsoft.Web.WebView2.WinForms.dll" "$PWD\apps\client\windows\App.cs"
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$jar;$PWD/.tools/build/android-15/core-lambda-stubs.jar" -d "$stage/classes" apps/client/android/Main.java
& "$env:JAVA_HOME/bin/jar.exe" cf "$stage/classes.jar" -C "$stage/classes" .
java -cp .tools/build/android-15/lib/d8.jar com.android.tools.r8.D8 --min-api 26 --lib "$jar" --output "$stage/dex" "$stage/classes.jar"
aapt2 compile --dir .cache/res -o "$stage/icons.zip"
aapt2 link "$stage/icons.zip" -I "$jar" --manifest apps/client/android/AndroidManifest.xml -o "$stage/app.apk"
& "$env:JAVA_HOME/bin/jar.exe" uf "$stage/app.apk" -C "$stage/dex" classes.dex
Copy-Item -Recurse $web "$stage/assets"
& "$env:JAVA_HOME/bin/jar.exe" uf "$stage/app.apk" -C $stage assets
zipalign -f 4 "$stage/app.apk" "$stage/aligned.apk"
$signDir=if($env:BOOM_LAN_TEST_SIGN_DIR){$env:BOOM_LAN_TEST_SIGN_DIR}else{"$PWD/.cache"}
$key="$signDir/test.jks"
$pass="$signDir/sign.local"
if($env:BOOM_LAN_TEST_SIGN_DIR -and (!(Test-Path $key) -or !(Test-Path $pass))){throw '指定的测试签名材料不完整，禁止覆盖或更换'}
try {
 if(!(Test-Path $key)){
   if(Test-Path $pass){throw "请先检查残留的签名文件"}
   [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)) | Set-Content $pass -Encoding ascii
   keytool -genkeypair -keystore $key -storepass:file $pass -keypass:file $pass -alias candidate -keyalg RSA -keysize 3072 -validity 3650 -dname 'CN=Boom With Friend Test'
 }
 $apk=if($Probe){"$stage/probe.apk"}else{"$PWD/artifacts/android/BoomWithFriend-v1-android-test.apk"}
 java -jar .tools/build/android-15/lib/apksigner.jar sign --v4-signing-enabled false --ks $key --ks-pass "file:$pass" --out $apk "$stage/aligned.apk"
 java -jar .tools/build/android-15/lib/apksigner.jar verify --verbose --print-certs $apk
} finally { $stage | Set-Content ".cache/$base-path" }
if(!$Probe){ & .tools/nsis/Bin/makensis.exe /INPUTCHARSET UTF8 /V2 "/DINPUT=$win" "/DOUTPUT=$PWD\artifacts\windows\BoomWithFriend-v1-x64-setup.exe" "$PWD\apps\client\windows\setup.nsi" }
