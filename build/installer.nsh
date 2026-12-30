; The uninstaller, which updates also run, deletes the whole install folder, so it must be a folder
; that only this app uses. electron-builder just checks that the path has the app's name somewhere, and
; checks nothing in a silent install: "/D=D:\Games", or winget's --location, would take D:\Games
; itself, and later delete it.
; Based on Stremio Enhanced, which does this for the folder page.

; Name of the folder used up to 0.5.0. Silent updates stay in it.
!define OLD_FOLDER "${APP_PACKAGE_NAME}"

; The name of the files has no apostrophe; the name on screen has.
!macro customHeader
  !pragma warning disable 6029 ; "specified multiple times": electron-builder sets it first
  Name "${SHORTCUT_NAME}"
  BrandingText "${SHORTCUT_NAME} ${VERSION}"
!macroend

!macro splitInstallDir
  StrCpy $0 $INSTDIR 1 -1
  ${If} $0 == "\"
    StrCpy $INSTDIR $INSTDIR -1
  ${EndIf}
  ${GetFileName} $INSTDIR $0
!macroend

; Always for the current user only: no administrator question, now or in an update.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

!macro customInit
  ${If} ${Silent}
    Push $0
    !insertmacro splitInstallDir
    ${If} $0 != "${APP_FILENAME}"
    ${AndIf} $0 != "${OLD_FOLDER}"
      ${If} $installMode == "all"
        ; electron-builder reads /D again after this point: better not to install
        SetErrorLevel 2
        Quit
      ${EndIf}
      StrCpy $INSTDIR "$INSTDIR\${APP_FILENAME}"
    ${EndIf}
    Pop $0
  ${EndIf}
!macroend

; Runs after the folder page, right before installing.
!macro customPageAfterChangeDir
  Page custom useDedicatedInstallDir

  Function useDedicatedInstallDir
    Push $0
    !insertmacro splitInstallDir
    ${If} $0 == "${OLD_FOLDER}"
      ; Next to it instead of inside it
      ${GetParent} $INSTDIR $INSTDIR
      StrCpy $INSTDIR "$INSTDIR\${APP_FILENAME}"
    ${ElseIf} $0 != "${APP_FILENAME}"
      StrCpy $INSTDIR "$INSTDIR\${APP_FILENAME}"
    ${EndIf}
    Pop $0
    ; Nothing to show, continue to the next page
    Abort
  FunctionEnd
!macroend
