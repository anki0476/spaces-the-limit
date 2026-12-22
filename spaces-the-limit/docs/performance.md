# How much work does one booth flight need?

**20 December 2026 · Windows x64 · AMD Ryzen 5 5600H · AMD Radeon Graphics**

The test machine ran the self-contained game offline. The benchmark separates flight computation, 3D rendering and spectator updates. Each has a different unit of work.

## Flight guidance

The original HUD asked [the physics engine](../physics.js) to simulate an unbraked landing and a sequence of brake taps at every update. During ascent the display only needs a projected maximum altitude, a fuel budget and a release cue. The revised HUD defers the landing simulations until the pilot takes over the final approach. It still uses the full coast integration to predict the peak.

| Forecast path | Median time for 1,083 updates | Range over nine runs |
| --- | ---: | ---: |
| Full prediction at every update | 386.94 ms | 367.14–410.83 ms |
| HUD with landing detail on demand | 50.82 ms | 46.88–57.44 ms |

**The HUD spent 86.9% less time computing guidance** in this replay. The difference covers a whole flight, about 0.31 ms per update on average. Rendering, sound, browser layout and input handling are outside this measurement.

![WebStorm Run output for both guidance paths and the V8 CPU samples](showcase/guidance-profile.jpg)

WebStorm launched the [comparison](../test/forecast-profile.cjs) with Node 22.20.0. A scripted pilot held launch for 10.55 seconds and landed successfully. The benchmark collected one state per four simulation ticks, then replayed the same states through both paths in alternating order. Each path had three warm-ups followed by nine timed passes. Separate V8 CPU samples identified vertical flight integration as the main cost. Sampling time is excluded from the medians.

The [equivalence test](../test/forecast.test.js) compares every field the HUD reads at every sampled frame for three flights with different fuel budgets. It freezes the input state to catch mutations. The [debugger trace](jetbrains-workflow.md) checks the one-tick boundary where the displayed percentages match despite a fuel shortfall.

## Spectator screen

When browser storage is unavailable, a second window gets a fresh copy of the standings on each two-second heartbeat. The old screen treated each copy as a changed leaderboard. Now [the spectator](../spectator.js) compares the displayed values, including a tie between places six and seven. It reuses the three podium canvases while live altitude and the challenge target continue updating.

| One simulated minute after initial display | Before | After |
| --- | ---: | ---: |
| Heartbeats with 300 unchanged standings | 30 | 30 |
| Extra calls to draw a podium rocket | 90 | 0 |

The [test](../test/spectator-heartbeat.test.js) uses the production spectator logic, structured clones, a mock document and a counting substitute for the renderer. It counts requested draws. It does not measure GPU memory, network traffic or frame rate. The test also changes a pilot name, crosses a tie boundary, resizes the screen and checks reconnection.

## Rendering at the pad

The [browser check](../test/booth-profile.cjs) uses Chrome 159.0.8154.110 with ANGLE over Direct3D 11. It cycles all seven rocket models, changes the callsign and flag and renders the ready, water deluge and ignition views. The measured section covers the deck camera at T−0.5 seconds and a one-pixel WebGL readback to wait for the draw. This forces synchronization and is unsuitable for estimating normal gameplay FPS.

These are three viewport sizes on **one laptop** at browser device scale 1. The game's own resolution limit changes the drawing buffer. Each size gets one warm-up cycle followed by three cycles of seven shots. The 95th percentile is the twentieth of 21 sorted times.

| Browser viewport | Drawing buffer | Median deck draw and readback | 95th percentile |
| --- | --- | ---: | ---: |
| 1280 × 720 | 1408 × 792 | 35.7 ms | 43.1 ms |
| 390 × 844 | 429 × 928 | 25.1 ms | 32.0 ms |
| 1920 × 1080 | 1490 × 838 | 33.6 ms | 38.4 ms |

**What looked like a leak.** In an initial moving-camera run, the 1080p geometry count rose from 310 to 311 after warm-up. A diagnostic pass tracked the extra geometry back to a mesh already present in the first cycle. The renderer first used it as the camera panned. The count held at 311 for five more cycles.

The repeatable check above fixes the title camera at the same instant for every pilot. It checks Three.js resource counts after each seven-rocket cycle. Across 84 pilot setups including warm-up, the end-of-cycle inventory held at **308 geometries, 18 textures and 39 shader programs**. These are object counts in the main renderer. This short check cannot establish memory use in bytes or rule out leaks during an all-day event.

The same fixed deck check ran in Edge 159.0.4402.72 on this laptop. Median and 95th-percentile times were 37.7 / 49.4 ms at 1280 × 720, 31.4 / 48.0 ms at 390 × 844 and 43.8 / 61.0 ms at 1920 × 1080. The inventory matched Chrome. Both sets of fixed deck measurements predate the engine light change below.

## Investigating a first-launch stall

The first launch looked slow even though Chrome's 95th-percentile frame interval was only 16.8 ms. The [raw samples](flight-samples.json) captured a single **1,932.7 ms interval**. One slow frame can disappear from a percentile. A separate Chrome CPU profile during first use put 1,770 samples in `getProgramInfoLog`, where the renderer waits for shader information. Compiling just the hidden atmospheric layer ahead of time left the delay in place.

The rocket used to hide one engine light and introduce another when switching flight phases. That changed the count of active lights and forced lit surfaces to use different shader programs. [The booster](../hardware.js) now holds one light in its frame. [The ascent effects](../ascent-fx.js) and landing flame set its position, color, intensity, range and decay. It stays in the scene with zero intensity between burns. The flame mesh, lighting parameters during burns, cameras and flight controls are unchanged.

These are the first sampled runs in fresh, offline headless browser sessions on the same laptop. The CSS viewport was 844 × 390 and the drawing buffer was 928 × 429. The final column shows the single longest launch frame interval.

| Build and browser | Launch FPS | Separation FPS | Cloud FPS | Landing FPS | Longest launch interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| Before · Chrome 159 | 20.9 | 46.9 | 52.7 | 46.1 | 1,932.7 ms |
| Before · Edge 159 | 23.9 | 50.6 | 60.0 | 60.0 | 1,816.2 ms |
| Shared light · Chrome 159 | 56.7 | 42.8 | 58.9 | 60.0 | 83.3 ms |

Chrome's second launch averaged 51.1 FPS before and 57.0 FPS after. First-run separation still took up to 166.5 ms per frame in the revised build. A separate instrumented run also showed a slow first ascent draw of 871 ms after the change. The length of this stall varies with compilation, caching and system load. These short samples show a promising first-launch result on one computer. They cannot predict a visitor's frame rate on another device. The modified build was measured in Chrome only.

## Optional cross-device benchmark

Deferred until a second machine is available. The measurements above describe a single laptop, including runs with different rendering presets.

Open the game folder in WebStorm. Run **Profile flight guidance** and **All game tests**. For the browser check, make Chrome and `playwright-core` available on that computer. Run the following from the game folder.

```sh
node test/forecast-profile.cjs
node --test test/spectator-heartbeat.test.js
node test/booth-profile.cjs
```

Keep the same game revision and power mode. Record the processor, OS, browser version, renderer string, viewport, drawing buffer and timings. Treat software rendering as a separate result. The command prints results locally and sends no telemetry. Set the environment variable `BOOTH_BROWSER` to `msedge` for Edge. Physical phone and second-computer measurements remain open.

### Spectator sender cost

The booth used to construct a comparison string on every frame, even when the spectator needed no new packet. The sender now compares fields directly, and the booth takes a pilot snapshot when the markings change. Flight phase, rescue stage, boost, pilot, mission and fuel warning changes still bypass the normal send interval.

Run `node test/broadcast-profile.cjs` from the game directory. Each pass feeds 100,000 updates at simulated 10 ms intervals to the sender and checks for exactly 10,000 transmissions. Both versions used the same stable pilot and mock channel. On Windows x64, Ryzen 5 5600H, Node 22.20.0, the median of nine passes after three warm-ups fell from 39.89 ms (25.81–53.37) to 7.89 ms (4.71–9.72). This measures sender CPU work in isolation. It excludes browser messaging, rendering and the cost of creating pilot snapshots. The absolute change is about 0.32 microseconds per update.

For the end-to-end check, run `node build.mjs` and `node test/five-missions.cjs` with Chrome and playwright-core available. The test uses two offline tabs with an accelerated clock. It checks the saved identity, model, flag and result against the active pilot, then compares the podium score with the live target.

### Event Horizon escape cost

Junie flagged the repeated flight predictions during escape. Before reducing their accuracy, Codex measured the entire simulated escape with `node test/escape-profile.cjs`. The script starts on the deck with Mira aboard and checks that the pilot wins each time. The pilot chooses inputs at 30 Hz and physics advances at 120 Hz.

On Windows x64, Ryzen 5 5600H and Node 22.20.0, a successful escape took 1,752 ticks. Across nine batches of 100 escapes after three warm-up batches, the median batch average was 2.537 ms per complete escape (2.331–3.144 ms). This measures accelerated simulation and pilot computation only. It excludes drawing, audio and browser input. The result gave us little reason to simplify the predictor on this machine.

### First-use cost from the pad to Vesper

The [scene profiler](../test/scene-profile.cjs) ran offline in headless Chrome 159.0.8154.113 on the Windows laptop with AMD Radeon Graphics and Direct3D 11 at a 1280 × 720 viewport. It drives mission 5 with the test pilot. For each shot it forces GPU completion with a one-pixel readback, then repeats the draw 11 times. It allows five seconds of setup after the pad sample. These are synchronized draw costs in milliseconds. They include first-use work and cannot predict live FPS.

Run `node test/scene-profile.cjs` after building. For comparison, save the earlier build separately and run `node test/scene-profile.cjs 2 renders/pre-audit.html index.html`. The order reverses on the second pass. The saved earlier build is a local measurement artifact. Build IDs below are the first 12 characters of SHA-256.

| First draw | Original 43290f6f2408, pass 1 | Revised b45ad7955a50, pass 1 | Original, pass 2 | Revised, pass 2 |
| --- | ---: | ---: | ---: | ---: |
| Initial pad | 6142.9 | 1503.5 | 1370.8 | 1445.9 |
| Countdown at 1.5 s | 920.9 | 75.8 | 98.6 | 68.7 |
| Ignition | 253.6 | 60.3 | 69.2 | 54.5 |
| Separation | 660.8 | 90.3 | 85.3 | 165.3 |
| Pad to orbit | 5760.2 | 98.1 | 515.2 | 129.0 |
| Rescue pod in orbit | 1855.0 | 58.9 | 612.7 | 79.4 |
| Portal at 3 s | 285.8 | 26.3 | 39.3 | 29.8 |
| Approach | 1575.4 | 142.8 | 260.2 | 182.0 |
| Nix landing | 1105.3 | 40.0 | 143.2 | 39.5 |

Only the original build ran first in a fresh Chrome process. Shader caching and system load can dominate those cold measurements. The second pass provides a closer comparison. The initial pad and separation were slower there. On the second pass, the 11 repeated landing draws had medians of 17.9 and 21.2 ms respectively. The main benefit was smaller pauses at scene changes. The first pad frame, initial approach and separation still warrant work.

The original setup spent up to 2,498 ms in a single idle callback on pass two. The revised build generates terrain in a worker and transfers the buffers. The [offline worker test](../test/planet-worker.cjs) checked all 23,724,032 bytes of colour, relief and weather data for equality with the synchronous generator, then exercised the fallback with workers disabled.

On this browser the renderer prepared 71 shader programs during setup. That uses more resources up front. The largest measured idle callback was still 614 ms on pass two. The combined pad and orbit light rig needed five additional programs on first draw, down from 18. Keeping the rescue beacon in the light rig at zero intensity while hidden avoided a lighting change at landing, which went from six new programs to zero. Devices without parallel shader compilation or floating-point render targets retain on-demand compilation.

### First touch and audio startup

The graphics comparison predates the final audio change. On a direct practice launch the browser opens the audio device on the first trusted input. A sequential automation attempt waited for this work before sending the second tap. That produced a gap of 1,664 ms and correctly failed the 350 ms rule. The [mission scenario](../test/horizon-browser.cjs) now exercises pause and resume before its timed gesture, like entering orbit after an active launch. A separate [first-touch test](../test/audio-unlock.cjs) sends two real browser taps without waiting for the first handler to finish. The first cold check recorded 152.3 ms between the inputs and ignited purple Nitro.

In Chrome, unpacking the two embedded audio banks took a median of 230.4 ms with the old conversion, 2.3 ms using native Base64 decoding and 15.1 ms with the compatibility loop. The five measured passes followed one warm-up for each path. All 1,488,136 bytes matched. Run `node test/audio-unlock.cjs`. This timing excludes audio-device startup and decompression. The final package ID is `1f93eef8c094`.

### Adaptive settings · 22 December 2026

Auto starts at High and evaluates median frame intervals in 1.2-second windows with at least five samples. Two consecutive windows above 28 ms lower the preset. Ten consecutive windows below 18.8 ms raise it, up to High. Manual choices lock the quality. Pauses, hidden tabs and idle menus do not contribute samples. The controls affect the 3D render buffer, contact shading and shadow updates independently of the HUD.

In Chrome 159 on Windows, ANGLE reported AMD Radeon(TM) Graphics over Direct3D 11. The viewport was 1280 × 720. Each value below is the median in milliseconds of 11 repeated draws after one initial draw of the same scene. The test waits for a pixel readback. These numbers measure draw cost and do not predict live FPS.

| Scene | High · 1408 × 792 | Low · 921 × 518 | Low · SwiftShader |
| --- | ---: | ---: | ---: |
| Liftoff | 18.5 | 11.6 | 631.4 |
| Satellite separation | 20.5 | 13.5 | 393.9 |
| Nix descent | 8.6 | 5.1 | 161.8 |
| Escape | 8.7 | 5.0 | 176.0 |

These are single passes on one laptop. First-use stalls remain. For example, the first handoff draw took 374.8 ms on High and 324.1 ms on Low. SwiftShader is a software stress test on the same machine. It was too slow for a booth even on Low. Use hardware acceleration and run the portable benchmark on any additional event device.

To repeat, set `FLIGHT_QUALITY` to `High` or `Low` and run `node test/scene-profile.cjs`. Set `FLIGHT_SOFTWARE=1` only for the software comparison. [Controller tests](../test/operator.test.js) separately exercise sustained drops, isolated slow frames, gradual recovery and fixed quality.

### Portable flight benchmark

Run `node test/device-benchmark.mjs` after building. Copy only `renders/device-benchmark.html` to the test device. Open it directly in a WebGL 2 browser that supports local HTML with JavaScript. Select **Run benchmark**, keep the window visible and at a fixed size, then **Save JSON**. Repeat twice in the same tab. Label the first run separately and keep the three files together with the device and browser details.

This file uses the packaged renderer, assets and replay. It excludes live inputs, audio, scoring and the HUD. Each scene gets one second of warm-up and a sample of at least three seconds. The export includes the packaged game's SHA-256 prefix, viewport, actual drawing buffer, frame count, elapsed time, FPS, frame interval percentiles, longest interval and count over 50 ms. Hiding or resizing the window cancels the run. No scores or photos are read.

The [automated check](../test/device-benchmark-check.cjs) runs with `node test/device-benchmark-check.cjs 3`. It checks the local download against the build, verifies the scene sequence and frame statistics, tests cancellation and fails on browser errors or HTTP requests.

[Architecture diagram](../ARCHITECTURE.md) · [WebStorm workflow](jetbrains-workflow.md) · [Screenshot credit](../AI_SHOWCASE.md)
