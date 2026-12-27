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
; Always asks, with English first, like the app itself.
ShowLanguageDialog=yes
LanguageDetectionMethod=none

[Languages]
Name: "en"; MessagesFile: "compiler:Default.isl"
Name: "pt"; MessagesFile: "compiler:Languages\Portuguese.isl"

[CustomMessages]
en.DesktopIcon=Create a desktop shortcut
pt.DesktopIcon=Criar atalho no ambiente de trabalho
en.OpenZuvo=Open Zuvo
pt.OpenZuvo=Abrir o Zuvo
en.Uninstall=Uninstall Zuvo
pt.Uninstall=Desinstalar o Zuvo
en.NeedsWebView=Zuvo needs the Microsoft Edge WebView2 Runtime.%nInstall it and open this installer again: %1
pt.NeedsWebView=O Zuvo precisa do Microsoft Edge WebView2 Runtime.%nInstala-o e abre este instalador outra vez: %1
en.DeleteSettings=Do you also want to delete your Zuvo settings (times, volumes and language)?
pt.DeleteSettings=Queres apagar também as tuas definições do Zuvo (tempos, volumes e idioma)?

[Tasks]
Name: "desktopicon"; Description: "{cm:DesktopIcon}"

[InstallDelete]
Type: filesandordirs; Name: "{app}\app"
; The name depends on the language, which may differ from the last time.
Type: files; Name: "{app}\Uninstall Zuvo.lnk"
Type: files; Name: "{app}\Desinstalar o Zuvo.lnk"
Type: files; Name: "{autoprograms}\Uninstall Zuvo.lnk"
Type: files; Name: "{autoprograms}\Desinstalar o Zuvo.lnk"

[Files]
Source: "..\..\dist\windows\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion

[Icons]
Name: "{autoprograms}\Zuvo"; Filename: "{app}\Zuvo.exe"
Name: "{autoprograms}\{cm:Uninstall}"; Filename: "{uninstallexe}"
Name: "{app}\{cm:Uninstall}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\Zuvo"; Filename: "{app}\Zuvo.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\Zuvo.exe"; Description: "{cm:OpenZuvo}"; Flags: nowait postinstall skipifsilent
; Updater.cs passes /RELAUNCH, so an update ends with the new version open.
Filename: "{app}\Zuvo.exe"; Flags: nowait; Check: IsUpdate

[Code]
function IsUpdate: Boolean;
begin
  Result := WizardSilent and (Pos('/RELAUNCH', Uppercase(GetCmdTail)) > 0);
end;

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
    SuppressibleMsgBox(FmtMessage(CustomMessage('NeedsWebView'), ['https://go.microsoft.com/fwlink/p/?LinkId=2124703']), mbError, MB_OK, IDOK);
end;

procedure CurUninstallStepChanged(Step: TUninstallStep);
var
  Data: String;
begin
  Data := ExpandConstant('{localappdata}\Zuvo');
  if (Step = usPostUninstall) and DirExists(Data) and not UninstallSilent then
    if MsgBox(CustomMessage('DeleteSettings'), mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
      DelTree(Data, True, True, True);
end;
