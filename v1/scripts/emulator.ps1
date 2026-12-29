param([switch]$Second)
. "$PSScriptRoot/env.ps1"
$name=if($Second){'boomB'}else{'boom'}
$port=if($Second){5584}else{5582}
$ram=if($Second){1536}else{3072}
$env:ANDROID_SDK_ROOT=$env:ANDROID_HOME
if(!(Test-Path .tools/platform-tools)){Copy-Item -Recurse .tools/adb/platform-tools .tools/platform-tools}
$env:ANDROID_AVD_HOME="$PWD/.cache/avd"
$env:ANDROID_ADB_SERVER_PORT='5047'
$dir="$env:ANDROID_AVD_HOME/$name.avd"
New-Item -ItemType Directory -Force $dir,$env:ANDROID_USER_HOME | Out-Null
@"
avd.ini.encoding=UTF-8
path=$dir
target=android-34
"@ | Set-Content "$env:ANDROID_AVD_HOME/$name.ini" -Encoding ascii
@"
AvdId=$name
abi.type=x86_64
hw.cpu.arch=x86_64
hw.cpu.ncore=4
hw.ramSize=$ram
hw.lcd.width=864
hw.lcd.height=1800
hw.lcd.density=360
hw.keyboard=yes
hw.gpu.enabled=yes
hw.gpu.mode=swiftshader_indirect
image.sysdir.1=system-images/android-34/default/x86_64/
disk.dataPartition.size=3072M
tag.id=default
"@ | Set-Content "$dir/config.ini" -Encoding ascii
adb -P 5047 start-server
Start-Process .tools/emulator/emulator.exe -ArgumentList "-avd $name -port $port -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -no-metrics" -WindowStyle Hidden -RedirectStandardOutput "$PWD/.cache/emulator-$name.log" -RedirectStandardError "$PWD/.cache/emulator-$name.err" -PassThru | Select-Object Id
