import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.resolve(rootDir, 'public');

const serverUrl = process.env.APP_URL || 'http://localhost:3000';

const windowsBat = `@echo off
rem ========================================================
rem TypePro Desktop Application Launcher (Windows 10 / 11)
rem Launches TypePro in a dedicated standalone desktop window
rem ========================================================
title TypePro Typing Master
set APP_URL=${serverUrl}/?desktop=1

echo ========================================================
echo          Starting TypePro Desktop Application
echo ========================================================
echo.

rem Try Microsoft Edge standalone app mode (built-in on all Windows 10/11)
start msedge.exe --app="%APP_URL%" --window-size=1280,820 2>nul
if %errorlevel% equ 0 goto done

rem Try Google Chrome standalone app mode
start chrome.exe --app="%APP_URL%" --window-size=1280,820 2>nul
if %errorlevel% equ 0 goto done

rem Try Brave Browser standalone app mode
start brave.exe --app="%APP_URL%" --window-size=1280,820 2>nul
if %errorlevel% equ 0 goto done

rem Fallback to default browser
start "" "%APP_URL%"

:done
exit
`;

const windowsCmd = `@echo off
title TypePro Desktop Suite
cls
echo ========================================================
echo          TypePro Typing Master - Desktop Suite
echo ========================================================
echo [1] Launch TypePro in Dedicated Desktop Window
echo [2] Launch 100%% Offline Standalone Desktop App
echo [3] Install TypePro to BlueStacks / Android Emulator
echo [4] Create Desktop Shortcut
echo [5] Exit
echo ========================================================
set /p choice="Select an option (1-5): "

if "%choice%"=="1" (
    start msedge.exe --app="${serverUrl}/?desktop=1" 2>nul || start chrome.exe --app="${serverUrl}/?desktop=1" 2>nul || start "" "${serverUrl}/?desktop=1"
    exit
)
if "%choice%"=="2" (
    if exist "TypePro-Offline-Master.html" (
        start "" "TypePro-Offline-Master.html"
    ) else (
        echo Offline master file not found in current folder.
        pause
    )
    exit
)
if "%choice%"=="3" (
    if exist "TypePro-v2.0.4.apk" (
        echo Installing TypePro-v2.0.4.apk via ADB...
        adb install -r TypePro-v2.0.4.apk 2>nul || start "" "TypePro-v2.0.4.apk"
    ) else (
        echo APK file not found in current folder.
        pause
    )
    exit
)
if "%choice%"=="4" (
    powershell "$s=(New-Object -COM WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\\TypePro.lnk');$s.TargetPath='${serverUrl}/?desktop=1';$s.IconLocation='shell32.dll,44';$s.Save()"
    echo Desktop Shortcut Created Successfully!
    pause
    exit
)
exit
`;

const macCommand = `#!/bin/bash
APP_URL="${serverUrl}/?desktop=1"
if [ -d "/Applications/Google Chrome.app" ]; then
    open -na "Google Chrome" --args --app="$APP_URL"
elif [ -d "/Applications/Brave Browser.app" ]; then
    open -na "Brave Browser" --args --app="$APP_URL"
elif [ -d "/Applications/Microsoft Edge.app" ]; then
    open -na "Microsoft Edge" --args --app="$APP_URL"
else
    open "$APP_URL"
fi
exit 0
`;

const linuxSh = `#!/bin/bash
APP_URL="${serverUrl}/?desktop=1"
if command -v google-chrome &> /dev/null; then
    google-chrome --app="$APP_URL" &
elif command -v chromium-browser &> /dev/null; then
    chromium-browser --app="$APP_URL" &
elif command -v brave-browser &> /dev/null; then
    brave-browser --app="$APP_URL" &
elif command -v xdg-open &> /dev/null; then
    xdg-open "$APP_URL" &
else
    echo "Please open $APP_URL in your browser."
fi
exit 0
`;

const emulatorBat = `@echo off
title TypePro - Android APK Emulator Installer
echo ========================================================
echo      TypePro APK - Android Emulator Installation
echo ========================================================
echo.
echo Checking for ADB / Connected Emulators (BlueStacks, WSA, LDPlayer, Nox)...
adb devices
echo.
echo Installing TypePro-v2.0.4.apk into active emulator...
adb install -r TypePro-v2.0.4.apk
if %errorlevel% neq 0 (
    echo.
    echo ADB command not found or no emulator running.
    echo Attempting to launch APK with default emulator program...
    start "" "TypePro-v2.0.4.apk"
) else (
    echo.
    echo [SUCCESS] TypePro APK successfully installed to emulator!
)
echo.
pause
`;

const readme = `========================================================================
             TYPEPRO TYPING MASTER - OFFICIAL DESKTOP SUITE
                         Version 2.0.4
========================================================================

Welcome to the TypePro Desktop & APK Suite! This package gives you multiple
ways to enjoy TypePro on Windows, macOS, Linux, and Android Emulators on PC.

------------------------------------------------------------------------
1. HOW TO RUN ON WINDOWS PC
------------------------------------------------------------------------
Option A (Recommended - Standalone App Window):
  Double-click "TypePro-Windows-App.bat".
  This launches TypePro in a clean, dedicated standalone desktop window
  without any browser address bar or tabs (like Discord/VS Code).

Option B (Interactive Menu & Desktop Shortcut):
  Double-click "TypePro-Windows-Standalone.cmd".
  From here you can launch the app, create a desktop shortcut, or
  run the 100% offline master edition.

Option C (Direct Desktop Shortcut):
  Double-click "TypePro-Desktop.url".

------------------------------------------------------------------------
2. HOW TO RUN ON MACOS
------------------------------------------------------------------------
Double-click "TypePro-Mac-Launcher.command".
If macOS prompts about permissions, right-click and select "Open", or run:
  chmod +x TypePro-Mac-Launcher.command

------------------------------------------------------------------------
3. HOW TO RUN ON LINUX
------------------------------------------------------------------------
Run in terminal:
  chmod +x TypePro-Linux-Launcher.sh
  ./TypePro-Linux-Launcher.sh

------------------------------------------------------------------------
4. HOW TO RUN THE APK ON PC (ANDROID EMULATORS)
------------------------------------------------------------------------
Included file: "TypePro-v2.0.4.apk"

Method 1 (BlueStacks 5 / LDPlayer / NoxPlayer / MEmu):
  Simply drag and drop "TypePro-v2.0.4.apk" into your emulator window,
  or double-click "Install-To-Emulator.bat".

Method 2 (Windows 11 Windows Subsystem for Android / WSA):
  Open with WSA-PacMan or run:
  adb install -r TypePro-v2.0.4.apk

------------------------------------------------------------------------
5. 100% OFFLINE STANDALONE EDITION
------------------------------------------------------------------------
Included file: "TypePro-Offline-Master.html"
Double-click this file anytime! It runs 100% offline in any browser with:
  * All 20 typing lessons unlocked
  * Real-time Web Audio mechanical keyboard synthesizer
  * Speed tests with accuracy & WPM calculations
  * 4 Arcade typing mini-games
  * Printable Certificate of Proficiency

------------------------------------------------------------------------
6. NATIVE BROWSER PWA INSTALL (CHROME / EDGE)
------------------------------------------------------------------------
When visiting TypePro in Chrome or Edge, click the "Install" icon in your
browser address bar (or click "Download Desktop App" -> "Install PWA")
to add TypePro to your Windows Start Menu and Taskbar!

NO EXTERNAL API REQUIRED · 100% FREE & ZERO-COST · ENJOY TYPING!
========================================================================
`;

const urlShortcut = `[InternetShortcut]\r\nURL=${serverUrl}/?desktop=1\r\nIconIndex=0\r\nHotKey=0\r\nIDList=\r\n`;
const weblocShortcut = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n  <key>URL</key>\n  <string>${serverUrl}/?desktop=1</string>\n</dict>\n</plist>\n`;
const desktopEntry = `[Desktop Entry]\nVersion=2.0.4\nType=Link\nName=TypePro Desktop\nComment=Professional Desktop Typing Tutor & Games\nURL=${serverUrl}/?desktop=1\nIcon=input-keyboard\nCategories=Education;Utility;Game;\n`;

// Generate the offline HTML
import { generateOfflineMasterHtml } from '../src/lib/desktopGenerator.ts';
const offlineHtml = generateOfflineMasterHtml(serverUrl);

// Write individual files to public
fs.writeFileSync(path.join(publicDir, 'TypePro-Windows-App.bat'), windowsBat, 'utf-8');
fs.writeFileSync(path.join(publicDir, 'TypePro-Windows-Standalone.cmd'), windowsCmd, 'utf-8');
fs.writeFileSync(path.join(publicDir, 'TypePro-Mac-Launcher.command'), macCommand, { encoding: 'utf-8', mode: 0o755 });
fs.writeFileSync(path.join(publicDir, 'TypePro-Linux-Launcher.sh'), linuxSh, { encoding: 'utf-8', mode: 0o755 });
fs.writeFileSync(path.join(publicDir, 'Install-To-Emulator.bat'), emulatorBat, 'utf-8');
fs.writeFileSync(path.join(publicDir, 'README-Desktop-Installation.txt'), readme, 'utf-8');
fs.writeFileSync(path.join(publicDir, 'TypePro-Desktop.url'), urlShortcut, 'utf-8');
fs.writeFileSync(path.join(publicDir, 'TypePro-Desktop.webloc'), weblocShortcut, 'utf-8');
fs.writeFileSync(path.join(publicDir, 'TypePro-Desktop.desktop'), desktopEntry, 'utf-8');
fs.writeFileSync(path.join(publicDir, 'TypePro-Offline-Master.html'), offlineHtml, 'utf-8');

// Build the Zip
const zip = new JSZip();
const folder = zip.folder('TypePro-Desktop-v2.0.4');

folder.file('TypePro-Windows-App.bat', windowsBat);
folder.file('TypePro-Windows-Standalone.cmd', windowsCmd);
folder.file('Install-To-Emulator.bat', emulatorBat);
folder.file('TypePro-Mac-Launcher.command', macCommand);
folder.file('TypePro-Linux-Launcher.sh', linuxSh);
folder.file('TypePro-Desktop.url', urlShortcut);
folder.file('TypePro-Desktop.webloc', weblocShortcut);
folder.file('TypePro-Desktop.desktop', desktopEntry);
folder.file('TypePro-Offline-Master.html', offlineHtml);
folder.file('README-Desktop-Installation.txt', readme);

const apkPath = path.join(publicDir, 'TypePro-v2.0.4.apk');
if (fs.existsSync(apkPath)) {
  folder.file('TypePro-v2.0.4.apk', fs.readFileSync(apkPath));
}

const iconPath = path.join(publicDir, 'icon-512.png');
if (fs.existsSync(iconPath)) {
  folder.file('app-icon.png', fs.readFileSync(iconPath));
}

const zipBuffer = await zip.generateAsync({
  type: 'nodebuffer',
  compression: 'DEFLATE',
  compressionOptions: { level: 9 },
});

fs.writeFileSync(path.join(publicDir, 'TypePro-Desktop-Suite-v2.0.4.zip'), zipBuffer);
console.log('Successfully generated TypePro-Desktop-Suite-v2.0.4.zip (' + zipBuffer.length + ' bytes)');
