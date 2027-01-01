; fixed path on purpose, $INSTDIR can be any folder
!ifndef LUFTIFY_DATA
  !define LUFTIFY_DATA "$LOCALAPPDATA\Luftify"
!endif

!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $DeleteAppDataCheckboxState = 1
  ${AndIf} $UpdateMode <> 1
    SetShellVarContext current
    Delete "${LUFTIFY_DATA}\luft-player.db"
    Delete "${LUFTIFY_DATA}\luft-player.db-wal"
    Delete "${LUFTIFY_DATA}\luft-player.db-shm"
    Delete "${LUFTIFY_DATA}\luft-player.restore"
    Delete "${LUFTIFY_DATA}\active-account"
    Delete "${LUFTIFY_DATA}\active-account.pending"
    Delete "${LUFTIFY_DATA}\active-account.bak"
    Delete "${LUFTIFY_DATA}\spotify-account"
    Delete "${LUFTIFY_DATA}\bridge-pairing.key"
    Delete "${LUFTIFY_DATA}\local-music-folders.*"
    Delete "${LUFTIFY_DATA}\session*.json"
    Delete "${LUFTIFY_DATA}\session*.pending"
    RMDir /r "${LUFTIFY_DATA}\Accounts"
    RMDir /r "${LUFTIFY_DATA}\Backups"
    RMDir /r "${LUFTIFY_DATA}\Cache"
    RMDir /r "${LUFTIFY_DATA}\Diagnostics"
    RMDir /r "${LUFTIFY_DATA}\Friends"
    RMDir /r "${LUFTIFY_DATA}\Librespot"
    RMDir /r "${LUFTIFY_DATA}\Logs"
    RMDir /r "${LUFTIFY_DATA}\Webview"
    RMDir "${LUFTIFY_DATA}"
  ${EndIf}
!macroend
