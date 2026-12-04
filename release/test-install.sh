#!/usr/bin/env bash
set -euo pipefail
apk=release/DrawingPractice-Paper.apk
package=com.drawinglab.practice.paper
adb install "$apk"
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
