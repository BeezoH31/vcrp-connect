#define MyAppName "VCRP Connect"
#ifndef BuildVersion
#define BuildVersion "0.5.0"
#endif
#ifndef AppSource
#error AppSource required
#endif
#ifndef ReleaseOutput
#error ReleaseOutput required
#endif
[Setup]
AppId=com.playvcrp.connect
AppName={#MyAppName}
AppVersion={#BuildVersion}
AppPublisher=Vice City Roleplay
AppPublisherURL=https://www.playvcrp.com
DefaultDirName={localappdata}\Programs\VCRP Connect
DefaultGroupName=VCRP Connect
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#ReleaseOutput}
OutputBaseFilename=VCRP-Connect-{#BuildVersion}-windows-x64-Setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
SetupIconFile=..\app\connect.ico
UninstallDisplayIcon={app}\VCRP Connect.exe
CloseApplications=yes
RestartApplications=no
[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; Flags: unchecked
[Files]
Source: "{#AppSource}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{userprograms}\VCRP Connect"; Filename: "{app}\VCRP Connect.exe"; AppUserModelID: "com.playvcrp.connect"
Name: "{userdesktop}\VCRP Connect"; Filename: "{app}\VCRP Connect.exe"; Tasks: desktopicon; AppUserModelID: "com.playvcrp.connect"
[Run]
Filename: "{app}\VCRP Connect.exe"; Description: "Launch VCRP Connect"; Flags: nowait postinstall skipifsilent
