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

## Repeat on another computer

Open the game folder in WebStorm. Run **Profile flight guidance** and **All game tests**. For the browser check, make Chrome and `playwright-core` available on that computer. Run the following from the game folder.

```sh
node test/forecast-profile.cjs
node --test test/spectator-heartbeat.test.js
node test/booth-profile.cjs
```

Keep the same game revision and power mode. Record the processor, OS, browser version, renderer string, viewport, drawing buffer and timings. Treat software rendering as a separate result. The command prints results locally and sends no telemetry. Set the environment variable `BOOTH_BROWSER` to `msedge` for Edge. Physical phone and second-computer measurements remain open.

### Portable flight benchmark

Run `node test/device-benchmark.mjs` after building. Copy only `renders/device-benchmark.html` to the test device. Open it directly in a WebGL 2 browser that supports local HTML with JavaScript. Select **Run benchmark**, keep the window visible and at a fixed size, then **Save JSON**. Repeat twice in the same tab. Label the first run separately and keep the three files together with the device and browser details.

This file uses the packaged renderer, assets and replay. It excludes live inputs, audio, scoring and the HUD. Each scene gets one second of warm-up and a sample of at least three seconds. The export includes the packaged game's SHA-256 prefix, viewport, actual drawing buffer, frame count, elapsed time, FPS, frame interval percentiles, longest interval and count over 50 ms. Hiding or resizing the window cancels the run. No scores or photos are read.

The [automated check](../test/device-benchmark-check.cjs) runs with `node test/device-benchmark-check.cjs 3`. It checks the local download against the build, verifies the scene sequence and frame statistics, tests cancellation and fails on browser errors or HTTP requests.

[Architecture diagram](../ARCHITECTURE.md) · [WebStorm workflow](jetbrains-workflow.md) · [Screenshot credit](../AI_SHOWCASE.md)
