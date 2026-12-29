#requires -Version 7.0
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
Set-Location (Split-Path $PSScriptRoot)
New-Item -Force -ItemType Directory .cache/tmp,artifacts/reports,artifacts/windows,artifacts/android,artifacts/web,artifacts/server | Out-Null
$env:TEMP=$env:TMP="$PWD/.cache/tmp"
$env:npm_config_cache="$PWD/.cache/npm"
$env:ANDROID_HOME="$PWD/.tools"
$env:ANDROID_USER_HOME="$PWD/.cache/android"
$env:ANDROID_SDK_HOME="$PWD/.cache"
$env:JAVA_HOME=(Get-ChildItem .tools/jdk -Directory -ErrorAction SilentlyContinue | Select-Object -First 1).FullName
$env:PATH="$env:JAVA_HOME/bin;$PWD/.tools/build/android-15;$PWD/.tools/adb/platform-tools;$env:PATH"
$jar="$PWD/.tools/platform/android-35/android.jar"
