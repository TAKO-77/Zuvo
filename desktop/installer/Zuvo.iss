; Run scripts\build.bat first. The result is dist\ZuvoSetup.exe.
#define AppExe SourcePath + "..\..\dist\windows\Zuvo.exe"
#if !FileExists(AppExe)
  #error Corre scripts\build.bat antes de compilar o instalador.
#endif
#define AppVersion RemoveFileExt(GetVersionNumbersString(AppExe))

[Setup]
AppId={{6E0D3C58-91B7-4F0A-A7D2-3B8C5E14F9A6}
AppName=Zuvo
AppVersion={#AppVersion}
AppPublisher=TAKO-77
AppPublisherURL=https://github.com/TAKO-77/Zuvo
VersionInfoVersion={#AppVersion}
SetupIconFile=..\assets\Zuvo.ico
UninstallDisplayIcon={app}\Zuvo.exe
DefaultDirName={autopf}\Zuvo
DisableProgramGroupPage=yes
OutputDir=..\..\dist
OutputBaseFilename=ZuvoSetup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
; Installs for the current user, so it needs no administrator password.
PrivilegesRequired=lowest
; Created by Program.cs: setup and uninstall ask to close Zuvo while it is open.
AppMutex=Zuvo-running

[Languages]
Name: "portuguese"; MessagesFile: "compiler:Languages\Portuguese.isl"

[Tasks]
Name: "desktopicon"; Description: "Criar atalho no ambiente de trabalho"

[InstallDelete]
Type: filesandordirs; Name: "{app}\app"

[Files]
Source: "..\..\dist\windows\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion

[Icons]
Name: "{autoprograms}\Zuvo"; Filename: "{app}\Zuvo.exe"
Name: "{autodesktop}\Zuvo"; Filename: "{app}\Zuvo.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\Zuvo.exe"; Description: "Abrir o Zuvo"; Flags: nowait postinstall skipifsilent

[Code]
function RuntimeIn(Root: Integer; Key: String): Boolean;
var
  Version: String;
begin
  Result := RegQueryStringValue(Root, Key + '\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', Version)
    and (Version <> '') and (Version <> '0.0.0.0');
end;

function InitializeSetup: Boolean;
begin
  Result := RuntimeIn(HKEY_CURRENT_USER, 'Software') or RuntimeIn(HKEY_LOCAL_MACHINE, 'Software')
    or RuntimeIn(HKEY_LOCAL_MACHINE, 'Software\WOW6432Node');
  if not Result then
    SuppressibleMsgBox('O Zuvo precisa do Microsoft Edge WebView2 Runtime.' + #13#10 +
      'Instala-o e abre este instalador outra vez: https://go.microsoft.com/fwlink/p/?LinkId=2124703', mbError, MB_OK, IDOK);
end;

procedure CurUninstallStepChanged(Step: TUninstallStep);
var
  Data: String;
begin
  Data := ExpandConstant('{localappdata}\Zuvo');
  if (Step = usPostUninstall) and DirExists(Data) and not UninstallSilent then
    if MsgBox('Queres apagar também as tuas definições do Zuvo (tempos e volumes)?', mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
      DelTree(Data, True, True, True);
end;
