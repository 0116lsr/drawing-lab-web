#!/usr/bin/env bash
set -euo pipefail
apk=release/DrawingPractice-Paper.apk
package=com.drawinglab.practice.paper
previous="$RUNNER_TEMP/previous-paper.apk"
curl -fsSL --retry 3 https://github.com/0116lsr/drawing-lab-web/releases/download/v1.1.0/DrawingPractice-Paper.apk -o "$previous"
echo "6f611fc7c1d9af53231596c81470cd5f75559ca4e89f99684e2dfbd3e5114a30  $previous" | sha256sum -c
adb install "$previous"
adb install -r "$apk"
adb shell dumpsys package "$package" | grep 'versionName=1.2.0' 
adb shell pm path "$package"
activity="$package/com.drawinglab.practice.preview.PracticeActivity"
adb shell am start -W -n "$activity" | tee "$RUNNER_TEMP/launch.txt"
grep -q 'Status: ok' "$RUNNER_TEMP/launch.txt"
for _ in {1..25}; do
  if adb shell uiautomator dump /sdcard/paper.xml >/dev/null 2>&1 &&
     adb exec-out cat /sdcard/paper.xml > "$RUNNER_TEMP/paper.xml" &&
     grep -q '연습 선택' "$RUNNER_TEMP/paper.xml"; then
    echo 'Release APK loaded the drawing studio.'
    exit 0
  fi
  sleep 1
done
exit 1
