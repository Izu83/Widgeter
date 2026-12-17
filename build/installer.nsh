; Extra steps for the Widgeter installer (included by electron-builder's NSIS script).

!macro customUnInstall
  ; Take Widgeter out of "Start with Windows", even if the app can't do it itself any more.
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "app.widgeter.desktop"

  ; On a real uninstall (not an update), offer to remove widgets, photos and settings too.
  ${ifNot} ${isUpdated}
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Also delete your widgets, photos and settings?$\r$\n$\r$\nChoose No to keep them, in case you install Widgeter again later." /SD IDNO IDNO widgeter_keep_data
      SetShellVarContext current
      RMDir /r "$APPDATA\Widgeter"
    widgeter_keep_data:
  ${endIf}
!macroend
