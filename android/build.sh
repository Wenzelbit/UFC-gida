#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}}"
bt="${BUILD_TOOLS:-${sdk}/build-tools/35.0.0}"
jar="${ANDROID_JAR:-${sdk}/platforms/android-35/android.jar}"
if [[ ! -x "$bt/d8" || ! -f "$jar" ]]; then
  echo "Установите Android SDK Platform 35 и Build Tools 35.0.0, укажите ANDROID_HOME. См. android/README.md" >&2
  exit 1
fi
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
node -e 'const fs=require("fs"), file="dist/UFC-Gida.apk";const hash=require("crypto").createHash("sha256").update(fs.readFileSync(file)).digest("hex");fs.writeFileSync(file+".sha256", hash+"  UFC-Gida.apk\n");console.log(file,hash)'
