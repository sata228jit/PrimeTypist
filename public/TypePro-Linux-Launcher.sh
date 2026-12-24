#!/bin/bash
APP_URL="https://ais-pre-px3g2o2qh2jdjojczymtle-453909474703.asia-southeast1.run.app/?desktop=1"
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
