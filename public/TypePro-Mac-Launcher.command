#!/bin/bash
APP_URL="https://ais-pre-px3g2o2qh2jdjojczymtle-453909474703.asia-southeast1.run.app/?desktop=1"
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
