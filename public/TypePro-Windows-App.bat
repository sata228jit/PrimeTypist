@echo off
rem ========================================================
rem PrimeTypist Desktop Application Launcher (Windows 10 / 11)
rem Launches PrimeTypist in a dedicated standalone desktop window
rem ========================================================
title PrimeTypist Typing Master
set APP_URL=https://ais-pre-px3g2o2qh2jdjojczymtle-453909474703.asia-southeast1.run.app/?desktop=1

echo ========================================================
echo          Starting PrimeTypist Desktop Application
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
