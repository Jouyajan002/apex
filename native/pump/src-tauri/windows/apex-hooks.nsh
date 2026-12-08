; ═══════════════════════════════════════════════════════════════════════════
;  APEX — installer hooks (identity: pump)
;  The app is now named "APEX". The previous product ("APEX Pump Station Manager") used the same
;  identifier, so the WebView data folder (%LOCALAPPDATA%\<identifier>) is shared
;  and all user data stays exactly where it is.
;  After installing, the old program entry is removed: its files, its shortcuts
;  and its "Apps & features" entry ONLY. User data is never touched here.
; ═══════════════════════════════════════════════════════════════════════════

!macro NSIS_HOOK_PREINSTALL
  ; Another APEX identity already installed in the same place? (only possible if this PC
  ; had both old apps). Warn in interactive mode; silent in-app updates continue.
  ReadRegStr $R9 HKCU "Software\APEX" "Identity"
  StrCmp $R9 "" apex_pre_done
  StrCmp $R9 "pump" apex_pre_done
  IfSilent apex_pre_done
  MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "APEX is already installed on this computer with another data profile (store). Installing this package replaces that program (its data is kept on disk and in your cloud account). Continue?" IDOK apex_pre_done
  Abort
  apex_pre_done:
!macroend

!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr HKCU "Software\APEX" "Identity" "pump"

  ; ── remove the previous "APEX Pump Station Manager" program entry (current-user install) ──
  StrCpy $R0 "Software\Microsoft\Windows\CurrentVersion\Uninstall\APEX Pump Station Manager"
  ReadRegStr $R1 HKCU "$R0" "DisplayName"
  StrCmp $R1 "" apex_old_done

  ; old program files: only the default folder of the old product, never anything else
  StrCpy $R2 "$LOCALAPPDATA\APEX Pump Station Manager"
  StrCmp $R2 "$INSTDIR" apex_skip_files
  IfFileExists "$R2\uninstall.exe" 0 apex_skip_files
    RMDir /r /REBOOTOK "$R2"
  apex_skip_files:

  ; old shortcuts
  Delete "$SMPROGRAMS\APEX Pump Station Manager.lnk"
  Delete "$DESKTOP\APEX Pump Station Manager.lnk"
  ; old autostart value (if any) and the old "Apps & features" entry
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "APEX Pump Station Manager"
  DeleteRegKey HKCU "$R0"
  apex_old_done:
!macroend
