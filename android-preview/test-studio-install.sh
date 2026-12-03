#!/usr/bin/env bash
set -euo pipefail
package=com.drawinglab.practice.studio
activity="$package/com.drawinglab.practice.preview.PracticeActivity"
adb install "$RUNNER_TEMP/DrawingPractice.apk"
adb install "$RUNNER_TEMP/DrawingPractice-Studio.apk"
adb shell pm path com.drawinglab.app
adb shell pm path "$package"
log=$(adb shell am start -W -n "$activity")
echo "$log"
grep -q 'Status: ok' <<< "$log"
for _ in {1..25}; do
  if adb shell uiautomator dump /sdcard/drawing-window.xml >/dev/null 2>&1 &&
     adb exec-out cat /sdcard/drawing-window.xml > "$RUNNER_TEMP/drawing-window.xml" &&
     grep -q '연습 선택' "$RUNNER_TEMP/drawing-window.xml"; then
    echo 'The drawing studio loaded with the original application installed.'
    exit 0
  fi
  sleep 1
done
echo 'The drawing studio did not reach its lesson selector.' >&2
exit 1
