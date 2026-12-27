<p align="center"><img src="app/icon.svg" alt="" width="88" height="88"></p>

<h1 align="center">Zuvo</h1>

<p align="center">A pomodoro timer for Windows with built-in sounds for studying and working.</p>

<p align="center"><img src="docs/images/zuvo.png" alt="Zuvo with a focus session running, and the settings open" width="860"></p>

<p align="center"><img src="docs/images/mini.png" alt="Mini window with only the timer" width="240"></p>

- **Your own times.** Focus, break and long break from 1 to 180 minutes, and how many sessions come before the long break.
- **Seven sounds.** White noise, brown noise, rain, nature, piano, lo-fi and calm electronic, each with its own volume. They can play together.
- **Out of the way.** Sounds, times and language open from the gear in the top right corner, and a mini window keeps only the timer above the other windows.
- **English and Portuguese.** English is the default.
- **Offline.** No account and no network access. Settings stay on the computer, in `%LOCALAPPDATA%\Zuvo`.

The sounds are synthesised by the app while they play, so there are no audio files and no music licences involved. The interface follows the Windows light or dark mode.

## Install

1. Download **[ZuvoSetup.exe](https://github.com/TAKO-77/Zuvo/releases/latest/download/ZuvoSetup.exe)** and run it. It needs no administrator password.
2. The installer is not signed, so Windows may show "Windows protected your PC". Choose **More info**, then **Run anyway**.

Needs 64-bit Windows 10 or 11 with the Microsoft Edge WebView2 Runtime. The installer tells you if it is missing.

## Build and run

Needs Windows 10 or 11 with the Microsoft Edge WebView2 Runtime, and Node.js 22 or later for the tests. There are no packages to install.

```powershell
.\scripts\build.bat
.\dist\windows\Zuvo.exe
```

The program needs the whole `dist\windows` folder, not only the `.exe`. To make the installer, `dist\ZuvoSetup.exe`, compile `desktop\installer\Zuvo.iss` with Inno Setup after the build.

To work on the interface in a browser:

```powershell
python -m http.server 5188 --directory app
```

## Structure

| Path | Contents |
| --- | --- |
| `app/` | Interface in plain HTML, CSS and JavaScript |
| `app/timer.js` | Timer rules, independent of the page |
| `app/sounds.js` | Sound synthesis and mixer |
| `app/i18n.js` | Texts in each language |
| `desktop/` | Windows window (C#, WebView2), icon and libraries |
| `desktop/installer/` | Inno Setup script |
| `scripts/` | Build and icon generation |
| `tests/` | Timer and translation tests (`npm test`) |
| `docs/` | Images for this page |
| `dist/` | Build output, not versioned |
