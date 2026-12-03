[Setup]
AppId=DrawingPracticeStudio
AppName=드로잉 프랙티스
AppVersion=1.0.0
DefaultDirName={localappdata}\Programs\DrawingPractice
DefaultGroupName=드로잉 프랙티스
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=out
OutputBaseFilename=DrawingPractice-Setup-x64
SetupIconFile=drawing.ico
UninstallDisplayIcon={app}\DrawingPractice.exe
Compression=lzma2
SolidCompression=yes

[Files]
Source: "package\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\드로잉 프랙티스"; Filename: "{app}\DrawingPractice.exe"

[Run]
Filename: "{app}\DrawingPractice.exe"; Description: "드로잉 프랙티스 열기"; Flags: nowait postinstall skipifsilent
