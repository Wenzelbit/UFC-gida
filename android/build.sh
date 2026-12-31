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
key="${GIDA_KEY:-$HOME/.android/gida-debug.jks}"
if [[ -z "${GIDA_KEY:-}" && -f ../.gida-debug.jks ]]; then key=../.gida-debug.jks; fi
if [[ "${GIDA_DRAFT:-}" == 1 && ! -s "$key" ]]; then
  echo "Отсутствует ключ Android 0.4. Сборка для обновления остановлена." >&2
  exit 1
fi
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
if [[ ! -f "$key" ]];then
  mkdir -p "$(dirname "$key")"
  keytool -genkeypair -keystore "$key" -alias androiddebugkey -storepass android -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=GIDA Debug"
fi
"$bt/apksigner" sign --ks "$key" --ks-pass pass:android --out dist/UFC-Gida.apk "$dir/ready.apk"
"$bt/apksigner" verify --verbose --print-certs dist/UFC-Gida.apk > "$dir/cert"
cat "$dir/cert"
if [[ "${GIDA_DRAFT:-}" == 1 ]]; then
  grep -Fxq 'Signer #1 certificate SHA-256 digest: 55c1e1a9bc8fcd596997a087c5c9b8729fd8833a7c692513cf4b26301bec4763' "$dir/cert" || {
    echo 'Подпись не совпадает с Android 0.4' >&2
    exit 1
  }
fi
node -e 'const fs=require("fs"), file="dist/UFC-Gida.apk";const hash=require("crypto").createHash("sha256").update(fs.readFileSync(file)).digest("hex");fs.writeFileSync(file+".sha256", hash+"  UFC-Gida.apk\n");console.log(file,hash)'
