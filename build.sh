#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:?Set ANDROID_HOME}"
BT="${TOOLS:-$SDK/build-tools/35.0.0}"
JAR="${PLATFORM:-$SDK/platforms/android-35/android.jar}"
APP=app/src/main
mkdir -p build/{gen,classes,dex}
"$BT/aapt2" compile --dir "$APP/res" -o build/res.zip
"$BT/aapt2" link -o build/raw.apk -I "$JAR" --manifest "$APP/AndroidManifest.xml" -A "$APP/assets" --java build/gen build/res.zip
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -source 8 -target 8 -bootclasspath "$JAR:$BT/core-lambda-stubs.jar" -d build/classes $(find "$APP/java" build/gen -name '*.java')
"$BT/d8" --lib "$JAR" --min-api 26 --output build/dex $(find build/classes -name '*.class')
(cd build/dex && zip -q ../raw.apk classes.dex)
"$BT/zipalign" -f -p 4 build/raw.apk build/aligned.apk
if [ ! -f build/local.jks ]; then
    keytool -genkeypair -keystore build/local.jks -keyalg RSA -keysize 3072 -validity 10000 -alias local -storepass android -keypass android -dname 'CN=Shiri Local'
fi
"$BT/apksigner" sign --ks build/local.jks --ks-pass pass:android --out build/Shiri.apk build/aligned.apk
"$BT/apksigner" verify --verbose build/Shiri.apk
"$BT/aapt" dump badging build/Shiri.apk | head -16
