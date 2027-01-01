; Wait for Electron to release both the legacy and current binaries. Never force-kill a Tree.
!macro customCheckAppRunning
  StrCpy $R9 120
  palmWait:
    !insertmacro palmProbe "PalmTree.exe"
    !insertmacro palmProbe "Palm Tree.exe"
    Goto palmReady
  palmBusy:
    Sleep 250
    IntOp $R9 $R9 - 1
    StrCmp $R9 0 0 palmWait
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Salve e feche o Palm Tree antes de continuar." /SD IDCANCEL IDRETRY +2
    Abort
    StrCpy $R9 120
    Goto palmWait
  palmReady:
!macroend
!macro palmProbe name
  ${If} ${FileExists} "$INSTDIR\${name}"
    System::Call 'kernel32::CreateFileW(w "$INSTDIR\${name}", i 0x40000000, i 0, p 0, i 3, i 0, p 0) p.r0'
    StrCmp $0 -1 palmBusy
    System::Call 'kernel32::CloseHandle(p r0)'
  ${EndIf}
!macroend
!macro customInstall
  ; Clean up only the old per-user registration after the new installation succeeds.
  ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\PalmTree" "DisplayIcon"
  ${If} $0 == "$INSTDIR\PalmTree.exe"
    DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\PalmTree"
    Delete "$INSTDIR\PalmTree.exe"
    Delete "$INSTDIR\Uninstall.exe"
  ${EndIf}
!macroend
