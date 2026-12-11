The AeroVis TV app for Google TV / Android TV.

**Install:** download `AeroVis.apk` below and install it from a PC with ADB (`adb connect TV-IP`, then `adb install -r AeroVis.apk`). The full steps are in the [README](https://github.com/gvfirmeza/AeroVis#install-it-on-the-tv-google-tv--android-tv).

What's in it:
- 17 visualizations in the style of early-2000s media players, with Alchemy mode
- Three skins: Aero, Xbox and Car Stereo (the blue dot-matrix display of 2000s car stereos, playing the original animations from the [Carozerra](https://github.com/youxufkhan/carozerra) collection, downloaded when first shown, so it needs internet)
- Now Playing from whatever music app is playing on the TV
- Optional screensaver

The APK is signed with a debug key. If installing over an older copy complains about the signature, run `adb uninstall com.aerovis.tv` first (the app's settings are lost).
