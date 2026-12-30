Unicode true
RequestExecutionLevel user
Name "Palm Tree"
OutFile "PalmTree-Setup-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Palm Tree"
Icon "app\palm.ico"
UninstallIcon "app\palm.ico"
SetCompressor zlib
!include "MUI2.nsh"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\PalmTree.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PalmTree"
Section
  SetOutPath "$INSTDIR"
  File /r "app\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Palm Tree.lnk" "$INSTDIR\PalmTree.exe" "" "$INSTDIR\palm.ico"
  CreateShortcut "$DESKTOP\Palm Tree.lnk" "$INSTDIR\PalmTree.exe" "" "$INSTDIR\palm.ico"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "Palm Tree"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "1.0.0-beta.1"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\palm.ico"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "Software\Classes\.palmtree" "" "PalmTree.Document"
  WriteRegStr HKCU "Software\Classes\PalmTree.Document" "" "Palm Tree"
  WriteRegStr HKCU "Software\Classes\PalmTree.Document\DefaultIcon" "" "$INSTDIR\palm.ico"
  WriteRegStr HKCU "Software\Classes\PalmTree.Document\shell\open\command" "" '"$INSTDIR\PalmTree.exe" "%1"'
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\Palm Tree.lnk"
  Delete "$DESKTOP\Palm Tree.lnk"
  DeleteRegKey HKCU "${UNKEY}"
  ReadRegStr $0 HKCU "Software\Classes\.palmtree" ""
  StrCmp $0 "PalmTree.Document" 0 +2
  DeleteRegValue HKCU "Software\Classes\.palmtree" ""
  DeleteRegKey HKCU "Software\Classes\PalmTree.Document"
  !include "remove.nsh"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
