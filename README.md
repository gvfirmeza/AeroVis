# AeroVis

**A music visualizer in the style of early-2000s media players**, made to keep running on the TV while Spotify plays. Waves, smoke, tunnels and light rays slowly warp and shift color, like the Battery and Ambience visualizations from the Windows XP era. The visualization always fills the screen; skins change the interface on top of it, from Y2K / Frutiger Aero glass to the neon green of the first Xbox dashboard, or a 2000s car stereo with a glowing blue dot-matrix display.

It runs in a desktop browser and as a **Google TV / Android TV** app. On the TV it shows the song playing on Spotify and lets you control playback with the remote.

**▶ [Try it in your browser](https://gvfirmeza.github.io/AeroVis/web/)**

![Aero skin](docs/img/aero.jpg)

![Xbox skin](docs/img/xbox.jpg)

![Car Stereo skin](docs/img/deck.jpg)

![Some of the visualizations](docs/img/visuals.jpg)

## Features

- **23 visualizations** in five packs:
  - **Battery:** Supernova, Dandelion, Smoke or Water, Kaleidoscope, I See the Truth
  - **Ambience:** Hypnosis, Drain, Water, Blender, Niagara, Anon, X Marks the Spot
  - **Waves:** Ocean Mist, Scope
  - **Aura:** Colors in Motion, Aurora, Bubble
  - **Head Unit:** Dolphin Bay, Night Drive, Waterfall, Spectrum, Lighthouse, Ringed Planet: little animated pictures in the spirit of the blue displays of old car stereos, drawn from scratch
- **Alchemy mode:** switches visualizations by itself every so often, and sometimes blends two of them.
- **Doesn't listen to the audio.** The visuals run on their own, slow and continuous, like a screensaver. No microphone or audio permission needed.
- **3 skins**, which restyle the controls, menu, clock, notices, font and sounds:
  - **Aero** (default): glass and gloss, Frutiger Aero with an XP feel.
  - **Xbox:** neon green, translucent and 3D, inspired by the first Xbox dashboard: a glowing orb, tilted panels, pod buttons and a green grid. The visualizations turn green while it's on.
  - **Car Stereo:** a 2000s head unit: brushed-silver faceplate, chrome knob and 4-way pad with blue LED rings, rubber keys and a scrolling dot-matrix text display. While it's on, every visualization is shown as glowing cyan dots, dithered like an OEL screen, and the preset keys 1 to 6 jump to the Head Unit scenes.
- **Now Playing:** track name, artist and album art from Spotify. On the TV it reads whatever music app is playing; on a PC, it reads your Spotify account once you connect it. With nothing playing, nothing is shown and the visuals just keep running.
- **A menu you can drive with just the arrow keys**, built for a TV remote. Options include:
  - speed and intensity;
  - color palette (automatic, or fixed: blue, aqua, pink, Zune orange, etc.);
  - internal resolution and chunky pixels;
  - scanlines, 16-bit dithering and vignette;
  - clock.
- **TV screensaver** (experimental).

![Aero menu](docs/img/menu.jpg)

![Xbox menu](docs/img/xbox-menu.jpg)

![Head Unit scenes](docs/img/deck-scenes.jpg)

## Run it on a PC

Open **[gvfirmeza.github.io/AeroVis/web](https://gvfirmeza.github.io/AeroVis/web/)**, or download the repo and open `web/index.html` in Chrome or Edge (double-clicking the file works, nothing to install). It needs WebGL2, which every current browser has. Press `F` for full screen.

| Key | What it does |
|---|---|
| `←` `→` | Previous / next visualization |
| `Enter` or `M` | Opens the menu (Visualizations, Skins, Options, About) |
| `↑` `↓` | Moves into the skin's buttons (arrows to move, `Enter` to press) |
| `Space` | Play / pause |
| `N` `P` | Next / previous track |
| `A` | Alchemy on / off |
| `S` | Switch skin |
| `H` | Hide everything, visualization only |
| `F` | Full screen |
| `Esc` | Back / close |

### Show what's playing on Spotify (PC)

The page can't see other tabs or apps, so it asks Spotify directly what your account is playing, on any device: the desktop app, the web player or your phone. It needs a Spotify app of your own (free, takes a minute):

1. Go to [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard), log in and click **Create app**.
2. Any name and description. In **Redirect URIs** add `https://gvfirmeza.github.io/AeroVis/web/` (or the address you open AeroVis from). Tick **Web API** and save.
3. Copy the app's **Client ID**.
4. In AeroVis, open the menu → **Options** → **Spotify Client ID**, paste it, then choose **Spotify → Connect** and allow access.

Play/pause/skip from AeroVis needs Spotify Premium; showing the track works on any account. If Spotify says the user isn't registered, add your Spotify e-mail under **User Management** in the app's dashboard.

## Install it on the TV (Google TV / Android TV)

The TV app lives in `android/`: a Kotlin app with a WebView that loads the `web/` folder. You install it from a PC over ADB.

### 1. Build the APK

You need JDK 17+ and the Android SDK (platform 35). In `android/`, create a `local.properties` file with `sdk.dir=PATH-TO-SDK` and run:

```bash
./gradlew assembleDebug
```

The APK ends up in `android/app/build/outputs/apk/debug/app-debug.apk`.

### 2. Install ADB on the PC

Download Google's [SDK Platform-Tools](https://developer.android.com/tools/releases/platform-tools) and unzip it. On Windows, open a terminal inside the unzipped folder and use `.\adb` instead of `adb` in the commands below.

### 3. Enable debugging on the TV

1. Go to **Settings → System → About** and press OK about 7 times on **Android TV OS build** until Developer options are unlocked.
2. In **Settings → System → Developer options**, turn on **USB debugging**.
3. Find the TV's IP address in **Settings → Network & Internet** (select the connected network).

### 4. Connect and install

With the PC on the same network as the TV:

```bash
adb connect TV-IP
```

The first time, accept the prompt that shows up on the TV. Then install:

```bash
adb install -r app-debug.apk
```

### 5. Show the Spotify track

You need to grant access to the media session once:

```bash
adb shell cmd notification allow_listener com.aerovis.tv/com.aerovis.tv.MediaListener
```

Without it the app still works, it just doesn't show the track name. The play, pause and skip buttons keep working.

Then just play music on Spotify and open **AeroVis** from the TV's app list. On the remote:
- the arrows move and OK selects;
- **Back** closes the menu and, with nothing open, exits the app;
- **Menu** opens the menu;
- the remote's media buttons go straight to Spotify.

### 6. (Optional) Screensaver

Write down the current screensaver so you can switch back later:

```bash
adb shell settings get secure screensaver_components
```

Turn on AeroVis:

```bash
adb shell settings put secure screensaver_components com.aerovis.tv/.AeroDream
```

To switch back, run the same `put` with the value you wrote down. Some Google TVs force Google's ambient mode and may ignore this setting.

### Troubleshooting

- **See what's happening inside the app:** with the TV connected over ADB, open `chrome://inspect` in Chrome on the PC.
- **See the app's logs:**

  ```bash
  adb logcat -d -s AeroVis
  ```

- **Signature error when reinstalling:** the debug APK is signed with a key generated on the machine that built it. If `install -r` complains about the signature, uninstall and install again (the app's settings are lost):

  ```bash
  adb uninstall com.aerovis.tv
  ```

## How it works

The visuals use the classic technique of the old visualizers, done in WebGL2:
1. **Warp:** every frame takes the previous one and applies zoom, rotation, swirl, ripples, smoke flow and blur, darkening it a little.
2. **Light sources:** the image keeps receiving light from the edges, from a core with rays in the center, and from a fog. That's what keeps the screen always full.
3. **Shapes:** wave lines, rings and glows are drawn on top. The Head Unit scenes are drawn on a small 2D canvas instead and added at this step.
4. **Color:** the final image is colored by a single-hue palette that slowly rotates, and stretched to the screen from a low resolution (270 lines by default), with optional dithering and scanlines. The Car Stereo skin turns each pixel of a 144-line image into a round dot in four dithered levels.

There's no audio analysis: the "rhythm" comes from a smooth synthetic signal.

```
web/              the app (plain HTML/CSS/JS, no build step); this is what goes inside the APK
  js/engine.js      WebGL2: warp, light sources, shapes and retro compositing
  js/presets.js     layers, palettes and the 23 visualizations
  js/scenes.js      the Head Unit scenes (dolphins, night drive...), drawn on a 2D canvas
  js/director.js    transitions between visualizations and Alchemy mode
  js/signal.js      synthetic signal that drives the waves
  js/ui.js          menu, skins and arrow-key navigation
  js/skins.js       the Aero, Xbox and Car Stereo skins (their look lives in css/aero.css)
  js/nowplaying.js  Now Playing (Spotify account on a PC, media session on the TV)
  js/spotify.js     Spotify sign-in and "currently playing" polling for the PC
android/          TV app: WebView, media session reader, screensaver
tools/            page for testing visualizations on their own
docs/             project research and plan
```

### Bridge between the page and the Android app

- `window.AeroVis.setNowPlaying({title, artist, album, art, playing, position, duration})`: the app sends the track data.
- `window.AeroVis.back()`: the app calls it on the Back button; returns `false` if the page had nothing to close.
- `window.AeroVisAndroid.control('play' | 'next' | 'prev' | 'stop')`: the page sends commands to the player.

## Disclaimer

Fan project, not affiliated with Microsoft. Windows, Windows XP and Windows Media Player are trademarks of Microsoft. The visuals, interface and images in this repository were made from scratch, inspired by the look of the era. No files, code or images from the original products are included.

Xbox is a trademark of Microsoft. The Xbox skin is an homage to the look of the original console's dashboard, drawn entirely in CSS; it uses no logos or artwork from it. Its font is [Orbitron](https://github.com/theleagueof/orbitron), under the SIL Open Font License (`web/fonts/OFL-Orbitron.txt`).

The Car Stereo skin is inspired by the blue OEL displays of 2000s car stereos, and by [Carozerra](https://github.com/youxufkhan/carozerra), which brings their animations back. Its faceplate is drawn in CSS and its scenes are drawn in code from scratch: no brand, logo, photo or animation from any car stereo maker is included. Its display font is [DotGothic16](https://github.com/fontworks-fonts/DotGothic16), under the SIL Open Font License (`web/fonts/OFL-DotGothic16.txt`).
