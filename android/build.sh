#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
bt="${BUILD_TOOLS:-${ANDROID_HOME:-}/build-tools/35.0.0}"
jar="${ANDROID_JAR:-${ANDROID_HOME:-}/platforms/android-35/android.jar}"
dir="$(mktemp -d)"
trap 'rm -rf "$dir"' EXIT
mkdir -p "$dir"/{assets,classes}
node build.js
node -e 'for(const f of require("./server").clientFiles)require("fs").copyFileSync(f,process.argv[1]+"/"+f)' "$dir/assets"
if [[ -n "${ECJ:-}" ]];then
  java -jar "$ECJ" -1.8 -proc:none -classpath "$jar" -d "$dir/classes" android/Game.java
else
  javac -encoding UTF-8 -source 8 -target 8 -classpath "$jar" -d "$dir/classes" android/Game.java
fi
"$bt/d8" --min-api 26 --lib "$jar" --output "$dir" "$dir"/classes/ru/gida/fight/*.class
"$bt/aapt" package -f -M android/AndroidManifest.xml -I "$jar" -S android/res -A "$dir/assets" -F "$dir/game.apk"
(cd "$dir"; zip -q game.apk classes.dex)
"$bt/zipalign" -f 4 "$dir/game.apk" "$dir/ready.apk"
key="${GIDA_KEY:-$HOME/.android/gida-debug.jks}"
if [[ ! -f "$key" ]];then
  mkdir -p "$(dirname "$key")"
  keytool -genkeypair -keystore "$key" -alias androiddebugkey -storepass android -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=GIDA Debug"
fi
"$bt/apksigner" sign --ks "$key" --ks-pass pass:android --out dist/UFC-Gida.apk "$dir/ready.apk"
"$bt/apksigner" verify --verbose dist/UFC-Gida.apk
