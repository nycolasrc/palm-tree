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
  ; Probe with OPEN_EXISTING so a busy executable cannot cause a partial upgrade.
  checkApp:
    IfFileExists "$INSTDIR\PalmTree.exe" 0 extractApp
    StrCpy $1 20
  waitApp:
    System::Call 'kernel32::CreateFileW(w "$INSTDIR\PalmTree.exe", i 0x40000000, i 0, p 0, i 3, i 0, p 0) p.r0'
    StrCmp $0 -1 busyApp
    System::Call 'kernel32::CloseHandle(p r0)'
    Goto extractApp
  busyApp:
    Sleep 250
    IntOp $1 $1 - 1
    StrCmp $1 0 0 waitApp
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Não foi possível atualizar PalmTree.exe. Salve seu trabalho, feche o Palm Tree e tente novamente. Se já estiver fechado, confira a permissão de gravação da pasta." /SD IDCANCEL IDRETRY checkApp
    Abort
  extractApp:
    File /r "app\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Palm Tree.lnk" "$INSTDIR\PalmTree.exe" "" "$INSTDIR\palm.ico"
  CreateShortcut "$DESKTOP\Palm Tree.lnk" "$INSTDIR\PalmTree.exe" "" "$INSTDIR\palm.ico"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "Palm Tree"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${RELEASE}"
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
