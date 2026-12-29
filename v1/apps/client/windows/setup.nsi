Unicode True
RequestExecutionLevel user
!include "MUI2.nsh"
Name "Boom With Friend"
OutFile "${OUTPUT}"
InstallDir "$LOCALAPPDATA\Programs\BoomWithFriend"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
Section
  SetOutPath "$INSTDIR"
  File /r "${INPUT}\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Boom With Friend.lnk" "$INSTDIR\BoomWithFriend.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BoomWithFriend" "DisplayName" "Boom With Friend"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BoomWithFriend" "DisplayVersion" "1.0.0"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BoomWithFriend" "UninstallString" '$\"$INSTDIR\Uninstall.exe$\"'
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\Boom With Friend.lnk"
  Delete "$INSTDIR\BoomWithFriend.exe"
  Delete "$INSTDIR\Microsoft.Web.WebView2.Core.dll"
  Delete "$INSTDIR\Microsoft.Web.WebView2.WinForms.dll"
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\LICENSE.txt"
  Delete "$INSTDIR\NOTICE.txt"
  Delete "$INSTDIR\web\assets\index-*.js"
  Delete "$INSTDIR\web\assets\index-*.css"
  Delete "$INSTDIR\web\index.html"
  Delete "$INSTDIR\web\licenses.txt"
  RMDir "$INSTDIR\web\assets"
  RMDir "$INSTDIR\web"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BoomWithFriend"
SectionEnd
