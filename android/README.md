# Android app

A small Android app that opens https://finance-business-manager.vercel.app full screen. The site does all the work, so site updates appear without a new APK. The app adds file uploads, downloads to the phone, printing, copying links and an offline screen. It needs Android 8 or later.

## Build

On Ubuntu 24.04, no Android Studio or Android SDK needed:

```bash
sudo apt-get install aapt apksigner zipalign dalvik-exchange openjdk-21-jdk-headless
```

```bash
KEYSTORE=/path/to/key.jks KEYSTORE_PASSWORD=... ./build.sh
```

The APK is written to `build/finance-business-manager.apk`. Raise `versionCode` in `AndroidManifest.xml` for every new release.

This repository is public, so never commit the signing key. Phones accept an update only when it is signed with the same key as the installed app.

The address is `site_url` in `res/values/strings.xml`. Change it there if the site moves to its own domain.
