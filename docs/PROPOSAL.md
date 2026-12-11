# TV Music Visualizer: research and proposal

> Goal: a Google TV (TCL) app that stays on screen while Spotify plays in the background and reacts to the music with visualizations **as faithful as possible** to Windows Media Player's (XP/Vista era), with a Y2K / Frutiger Aero UI.

## Decisions (updated after discussion)

- **It doesn't listen to the music.** The visuals run on their own, like a screensaver. An internal "fake song" gives the waves their rhythm. This removes the biggest technical risk (audio capture). Sections 2 and 3 below are kept as a record of the research.
- **No switching visuals on the beat.**
- **Kept**: reading the track name from Spotify and controlling play/next with the remote (Android phase).
- **Validate on the PC first** (`web/index.html`), then package the APK and install it over ADB.
- Working name: **AeroVis**.

---

## 1. How the WMP visualizers worked (and why they were so hypnotic)

### The original catalog

| Visualization | Version | What it looked like | Known presets |
|---|---|---|---|
| **Battery** | WMP 8 (default on XP) | The classic "psychedelic" one: radial explosions, tunnels, trails that spin and fade, with a waveform line (oscilloscope) drawn on top | dozens of presets (the family of the red reference image) |
| **Alchemy** | WMP 9+ | Keeps **picking and blending** effects by itself: water ripples, swirls, morphs, shifting colors. Has an EQ mode in WMP 11/12 | random by nature |
| **Ambience** | WMP 7–10 (gone in 11) | Softer and liquid: water, swirl, "drain" | Water, Swirl, Warp, Down the Drain, Bubble… *(names from memory, couldn't confirm online)* |
| **Bars and Waves** | WMP 7+ | Spectrum bars with peak "caps", oscilloscope | Bars, Scope, Ocean Mist, Fire Storm |
| **Musical Colors** | WMP 7–10 | Pulsing blocks/blobs of color | Colors In Motion… |
| **Spikes** | WMP 7+ | A spiky shape that pulses with the bass | Spike, Amoeba |
| **Plenoptic**, **Particle**, **DotPlane** | WMP 7+ | Particles, dots on a 3D plane | — |
| **Geiss** (3rd party) | plugin | Made by Ryan Geiss, who later created MilkDrop | — |

The blue hole-in-the-water reference image is exactly the "liquid Ambience/Alchemy" vibe.

### The technical secret (this is what makes it faithful)

Almost everything that looked "magic" comes from **three tricks**:

1. **Feedback buffer**: each frame is the previous frame **distorted** (zoom, rotation, wave-like displacement), **darkened** a bit and color-shifted. Then the new waveform is drawn on top. That's where the trails, tunnels and explosions come from. Same principle as Geiss/MilkDrop.
2. **Stretched low resolution**: WMP rendered into a small window and stretched it. That blur/pixelation and the color banding (16-bit) are part of the charm. Render it in crisp 4K and it **doesn't** look like WMP.
3. **"Crude" audio data**: low-resolution waveform and spectrum, smoothed. Somewhat "jittery" motion on the line, smooth in the background.

**Conclusion**: the fidelity comes from replicating the *pipeline* (feedback + warp + low internal resolution + period palettes), not from pretty modern effects. We do this in shaders (GPU), and the TV handles it easily because the internal resolution is low.

---

## 2. Problem #1: getting Spotify's audio

The app needs to "hear" what Spotify is playing **on the TV itself**.

| Option | How | Pros | Cons |
|---|---|---|---|
| **A. `Visualizer` API, session 0 (global mix)** ✅ recommended | Android API made for *exactly this*: delivers waveform + FFT of what's coming out of the speakers | No consent screen needed; the **projectM TV** app (Android TV) uses exactly this to visualize another app's playback | Officially "deprecated" on session 0, but still works on many devices; depends on TCL's firmware. Low capture rate (~20 Hz), interpolated to 60 fps |
| B. `AudioPlaybackCapture` (Android 10+) | Captures other apps' audio via MediaProjection | Good audio quality | Requires a "record screen" dialog, which TVs sometimes don't even have; Spotify may block capture |
| C. "No audio" mode | Animated visuals with a simulated beat | Always works | Doesn't really react |

**Mandatory first step**: a **tiny test APK** (one screen with spectrum bars) to install on the TCL and confirm that:
- Spotify **keeps playing** while our app is in front;
- option A receives Spotify's audio.

If it passes, the rest is polish. If it fails, try B and, as a last resort, C.

### Bonus: knowing the track and controlling Spotify
With a `NotificationListenerService` the app can read Spotify's **media session**:
- **track name, artist and album art** → shown like WMP did ("David Byrne / *Like Humans Do*" in the corner, green LCD text "Playing…");
- **control** play/pause/next from the remote, so the WMP-style buttons **actually work**.

On Google TV this permission is granted over ADB (`cmd notification allow_listener …`).

---

## 3. Recommended architecture

```
┌──────────── Android TV app (Kotlin) ────────────┐
│  • Captures audio (Visualizer API)              │
│  • Reads Spotify's media session (title/art)    │
│  • Controls Spotify (play/pause/next)           │
│  • Screensaver (DreamService)                   │
│              │ bridge (WebMessagePort, ~60 Hz)  │
│  ┌───────────▼───────────────────────────────┐  │
│  │ WebView                                    │  │
│  │  • Visualization engine in WebGL2/GLSL     │  │
│  │  • Y2K UI in HTML/CSS (glass, gloss, aqua) │  │
│  └────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────┘
```

**Why hybrid (native + WebView)?**
- A Frutiger Aero UI (glass, gloss, gradients, bubbles) comes out **much** better and faster in CSS than in native TV UI.
- Everything can be developed and tested **in the PC browser** (with an MP3 or the microphone) before going to the TV.
- The shaders work the same in both places.
- If TCL's WebView gets heavy, the low internal resolution (which is the authentic one anyway) solves it; as a last resort, port the shaders to native OpenGL ES.

Installation: sideload the APK (ADB from a PC, or "Send Files to TV"/Downloader).

---

## 4. The visualizations (faithful to the style, our own code)

Initial pack proposal, each with several presets:

1. **Battery-like**: the main pack, with feedback + warp + oscilloscope
   - *Supernova*: red radial explosion with a waveform line
   - *Time Tunnel*: a spinning tunnel that pulls the image into the center
   - *Kaleidoscope*: symmetric mirroring
   - *Web*: radial wave lines leaving trails
2. **Ambience-like**: water and liquid
   - *Drain*: the blue hole in the water
   - *Water*: concentric ripples on the bass
   - *Swirl*, *Bubbles*
3. **Bars & Waves**
   - *Bars* with falling peak caps, *Scope*, *Ocean Mist*, *Fire Storm*
4. **Spikes / Amoeba**: the pulsing shape
5. **Colors in Motion**: color blobs
6. **Album Art**: the current track's cover, warped and pulsing (WMP also had an "Album Art" mode)
7. **Alchemy (automatic mode)**: picks presets and *morphs* between them by itself, like the original. Probably the default mode.

All with: switchable palette, sensitivity, speed, and the "authenticity" options below.

---

## 5. Y2K / Frutiger Aero UI

### Screen modes (the "skins")
Made by us, in the style of the era. Microsoft logos/art can't be used, but the vibe can get very close:

- **Full screen**: just the visualizer. The skin shows up when any button is pressed and hides after a few seconds.
- **Luna (XP)**: a glossy blue WMP 9/10-style window: tabs on the side, green "Ready" LCD, play bubble.
- **Floating compact**: that oval silver/blue skin floating over a black background. Very aesthetic on a TV.
- **Glass (Vista/7)**: translucent black with tabs on top and a glossy blue play button (WMP 11).
- *(later)* a simple skin format (JSON + PNGs) for making your own.

> Importing the original `.wmz` files from the skins archive would require recreating WMP's skin engine (XML + JScript). That's out of the initial scope. The skins can be used as **visual reference** for ours.

### Menu (navigable with the remote)
WMP-style tabs: **Now Playing · Visualizations · Skins · Options**
- Glossy bubble buttons, blue-glow focus, "Windows-style" click sounds (made by us)
- **Visualizations**: grid with a live preview of each preset
- **Options**:
  - Sensitivity (gain) and smoothing
  - Switch visual: manual / every X seconds / every track / on strong beats
  - Palette: Luna Blue, Olive, Silver, Zune Black, Aqua, Y2K Pink, "from the album art" (automatic)
  - **Authenticity**: internal resolution (320×240 "old school" / 640×360 "classic" / HD), 16-bit dithering, CRT scanlines, ghosting
  - Show track name: always / on track change / never
  - Clock and sleep timer

### Remote
- ◀ ▶ previous/next preset · ▲ ▼ switch pack
- OK: show/hide the skin · hold OK: menu
- ⏯ ⏭ control Spotify

---

## 6. Extra ideas

- **Become the TV's screensaver**: when the TV sits idle with Spotify playing, the visualizer comes on instead of Google's photos. On Google TV this is enabled over ADB (`settings put secure screensaver_components …`), the same way Aerial Views does it.
- **Y2K splash**: an XP-boot-style loading screen with a running bar.
- **Track transition**: the new song's name appears big in the corner, like WMP did.
- **Beat detection**: flash/preset switch on strong beats ("party mode").
- **Easter eggs**: a secret preset unlocked with a code on the remote (↑↑↓↓…).

---

## 7. Development plan

| Phase | Deliverable | Status |
|---|---|---|
| **1. PC prototype** | WebGL2 engine (feedback/warp/retro), visuals, Alchemy mode, skins, arrow-navigable Aero menu, demo Now Playing | ✅ done |
| **2. Fine tuning** | Visuals redone based on the wiki screenshots (Battery/Ambience): screen always full, one hue at a time shifting slowly, smoke/rays/tunnels. Only the Full Screen and Luna skins (with hill and sky), clock in the XP font | ✅ done |
| **3. Android TV app** | Kotlin shell + WebView loading `web/`, Back key, screen kept on, APK installable over ADB | ✅ tested on the TV |
| **4. Spotify** | `NotificationListenerService` reading the media session (title, artist, art) and sending play/pause/next | ✅ tested on the TV |
| **5. Screensaver** | `DreamService` to become the Google TV screensaver (enabled over ADB) | 🔄 in the same APK, experimental |
| **6. Skins as interface themes** | The visual is always full screen; skins restyle the interface. Luna removed, Aero is the default, new Xbox skin (neon green, translucent, 3D, green visuals) | ✅ done |
| **7. Car Stereo skin** | Blue dot-matrix display with dithered dots and bloom, the 83 car stereo animations from Carozerra loaded at runtime, track/clock/meters drawn on the display, Y2K brushed-metal controls and menu | ✅ done |

## 8. Risks and open questions

- **Audio on the TCL** (biggest risk): can only be tested on the TV. That's why the test APK comes first.
- **Visual reference**: the screenshots of Battery's 26 presets, Ambience's 13 and Alchemy came from the [wmpvis.fandom.com](https://wmpvis.fandom.com/wiki/Battery) wiki. YouTube videos couldn't be opened from the development environment; screenshots or frames work instead.
- **App name**: can't be "Windows Media Player". Suggestions: *AeroVis*, *Luna Waves*, *XP Visualizations*, *MediaGlow*, *Y2Wave*.
- **How apps get installed on the TV** (ADB from a PC? Downloader app?): decides how the APK is delivered.

### Sources
- WMP Visualizations Wiki: [Battery](https://wmpvis.fandom.com/wiki/Battery), [Ambience](https://wmpvis.fandom.com/wiki/Ambience), [Alchemy](https://wmpvis.fandom.com/wiki/Alchemy) (galleries with a screenshot of each preset)
- Microsoft, WMP SDK: [User Overview](https://learn.microsoft.com/en-us/windows/win32/wmp/user-overview), [Presets](https://learn.microsoft.com/en-us/previous-versions/windows/desktop/wmp/presets), [Custom Visualizations](https://learn.microsoft.com/en-us/windows/win32/wmp/windows-media-player-custom-visualizations)
- [Ambience and Musical Colors removed after WMP 10](https://learn.microsoft.com/en-us/answers/a/12407355) · [Musical Colors: "Colors In Motion"](https://wmpvis.fandom.com/wiki/File:Musical_Colors_(Colors_In_Motion).png) · [Wine bug: Battery default in WMP9](https://www.winehq.org/pipermail/wine-bugs/2007-October/073932.html)
- Android: [Visualizer API](https://developer.android.com/reference/kotlin/android/media/audiofx/Visualizer) · [AudioPlaybackCapture](https://developer.android.com/media/platform/av-capture) · [Esper: session 0 deprecated but still present](https://www.esper.io/blog/android-equalizer-apps-inconsistent)
- [projectM TV (F-Droid)](https://f-droid.org/packages/nl.neerdael.projectmtv/): proof that another app can be visualized on Android TV through the Visualizer API
- Screensaver on Google TV: [Aerial Views](https://github.com/mouthofadesert/aerialviews) · [ADB guide](https://buzzblender.gitbook.io/buzzblender-docs/advanced-setup-with-adb-commands)
- Plane9: [Beyond3D](https://forum.beyond3d.com/threads/plane9-free-visualizer-with-realtime-cg-shader-editor.49298/) · [changelog](https://www.softpedia.com/progChangelog/Plane9-Changelog-129533.html) · [Betanews](https://betanews.com/article/plane9-is-a-fun-music-visualizer-and-screensaver)
- [milkshake: MilkDrop in WebGL](https://github.com/riptl/milkshake), reference for the feedback technique in the browser
