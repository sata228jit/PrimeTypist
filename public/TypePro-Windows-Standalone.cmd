@echo off
title PrimeTypist Desktop Suite
cls
echo ========================================================
echo          PrimeTypist Typing Master - Desktop Suite
echo ========================================================
echo [1] Launch PrimeTypist in Dedicated Desktop Window
echo [2] Launch 100%% Offline Standalone Desktop App
echo [3] Install PrimeTypist to BlueStacks / Android Emulator
echo [4] Create Desktop Shortcut
echo [5] Exit
echo ========================================================
set /p choice="Select an option (1-5): "

if "%choice%"=="1" (
    start msedge.exe --app="https://ais-pre-px3g2o2qh2jdjojczymtle-453909474703.asia-southeast1.run.app/?desktop=1" 2>nul || start chrome.exe --app="https://ais-pre-px3g2o2qh2jdjojczymtle-453909474703.asia-southeast1.run.app/?desktop=1" 2>nul || start "" "https://ais-pre-px3g2o2qh2jdjojczymtle-453909474703.asia-southeast1.run.app/?desktop=1"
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
    powershell "$s=(New-Object -COM WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\PrimeTypist.lnk');$s.TargetPath='https://ais-pre-px3g2o2qh2jdjojczymtle-453909474703.asia-southeast1.run.app/?desktop=1';$s.IconLocation='shell32.dll,44';$s.Save()"
    echo Desktop Shortcut Created Successfully!
    pause
    exit
)
exit
