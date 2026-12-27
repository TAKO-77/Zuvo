@echo off
setlocal
cd /d "%~dp0.."

echo [1/3] A testar o temporizador...
node --test tests/*.test.js >nul
if errorlevel 1 (echo Os testes falharam. Corre "npm test" para ver porque.& exit /b 1)

echo [2/3] A preparar dist\windows...
robocopy app dist\windows\app /MIR /NJH /NJS /NFL /NDL >nul
if errorlevel 8 exit /b 1
copy /y desktop\lib\*.dll dist\windows\ >nul
if errorlevel 1 exit /b 1

echo [3/3] A compilar Zuvo.exe...
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /codepage:65001 /win32manifest:desktop\Zuvo.manifest /win32icon:desktop\assets\Zuvo.ico /out:dist\windows\Zuvo.exe /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:desktop\lib\Microsoft.Web.WebView2.Core.dll /reference:desktop\lib\Microsoft.Web.WebView2.WinForms.dll desktop\Program.cs
if errorlevel 1 (echo Se o Zuvo estiver aberto, fecha-o e tenta outra vez.& exit /b 1)
echo Pronto: dist\windows\Zuvo.exe
