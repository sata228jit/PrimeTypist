@echo off
title PrimeTypist - Android APK Emulator Installer
echo ========================================================
echo      PrimeTypist APK - Android Emulator Installation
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
    echo [SUCCESS] PrimeTypist APK successfully installed to emulator!
)
echo.
pause
