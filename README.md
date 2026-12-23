# Space's the Limit

**How high can you go and still make it home?**

Altitude Run is a rocket landing challenge for one player at a time. Every extra second of thrust trades landing fuel for altitude. Only safe returns count toward the daily leaderboard.

[**Play Altitude Run**](https://anki0476.github.io/spaces-the-limit/?booth) · [All five missions](https://anki0476.github.io/spaces-the-limit/) · [Spectator screen](https://anki0476.github.io/spaces-the-limit/?spectator) · [Operator dashboard](https://anki0476.github.io/spaces-the-limit/?operator)

[![ORBIT racing NOVA’s cyan blueprint above Earth in Altitude Run](spaces-the-limit/docs/showcase/ghost-race.jpg)](https://youtu.be/3i3JWXomxiU)

[Watch the 2 min 24 s demo](https://youtu.be/3i3JWXomxiU) · [Read the development case study](spaces-the-limit/AI_SHOWCASE.md)

NOVA and ORBIT fly with scripted inputs in the demo. The ghost replays the previous pilot’s inputs. Fly higher and land safely to take the lead.

On desktop, open the spectator screen in a separate window in the same browser profile. Keep the game window focused. Each computer keeps its own leaderboard.

## Mission 05 · Event Horizon

Open **Booth → Other missions → Event Horizon** to race for the fastest round trip. Recover the booster, jump to Vesper and land on Nix before the ice breaks apart. Lift off with Mira. When Vesper pulls you into the disc, release thrust and wait for the purple cue. Double-tap **Space** to fire emergency Nitro and steer through the gap. Time another purple-to-red boost to open the return portal. The clock stops when you land safely at Pine Ridge. [Rescue controls and practice flights](spaces-the-limit/RESCUE.md)

## Play offline

Open the included [game file](spaces-the-limit/index.html) from disk in a browser with WebGL 2. No account, package installation or internet connection is needed. Altitude Run ranks safe landings by height. Choose **Other missions** for timed flights to Mars, the ISS, the Moon or the black hole Vesper.

For the event setup, start the local preview from the repository root with Node.js 22.20 or later.

```sh
cd spaces-the-limit
node serve.mjs
```

1. Open [Booth](http://127.0.0.1:8176/?booth). Choose a callsign and rocket, then skip the truck ride or watch the rollout.
2. Hold **Space** to launch. Release at the amber cue to save fuel. Steer back over the pad with **A/D** or **←/→**. Tap and release **Space** at each brake prompt. Touch controls work too.
3. Open **Pilot skill report** to review your flight or download a certificate after landing safely. Choose **Next pilot** to race the previous rocket’s blueprint ghost. Switch **Race ghost** off at the pad for a solo flight.
4. For an audience, open [Spectator](http://127.0.0.1:8176/?spectator) in a second window on the same computer, browser profile, host and port. Keep the booth focused. Standings are local to that browser. The optional selfie feature needs localhost or HTTPS and camera permission.

5. Open the [operator dashboard](http://127.0.0.1:8176/?operator) in the same browser profile to track sessions, landings and repeat play. Export a CSV for the selected day. The [host booth](http://127.0.0.1:8176/?booth&host) also links to the dashboard from Settings.

Choose **Replay** after a successful flight to switch cameras or review the landing in slow motion. New daily records trigger a highlight on the spectator display. Under **Settings**, choose automatic or fixed graphics quality and reduce motion. These controls leave flight physics and ranking unchanged.

Leave a fresh booth untouched for 30 seconds to see the daily leader’s rocket and a silent 3D flight demonstration. Press Space or tap to return to pilot setup.

[Standard game](http://127.0.0.1:8176/) · [Operator guide and flight model](spaces-the-limit/README.md) · [Booth test notes](spaces-the-limit/docs/booth-trial.md)

## Engineering highlights

The [architecture diagram](spaces-the-limit/ARCHITECTURE.md) follows a player's input through the 120 Hz simulation, replay, scoring and spectator display. A [WebStorm debugger trace](spaces-the-limit/docs/jetbrains-workflow.md) shows how one extra tick changes the landing reserve. The [performance report](spaces-the-limit/docs/performance.md) compares both forecast paths on the same flight and explains how to repeat the measurements.

## Build and test

From `spaces-the-limit/`, run the following with Node.js. The build and unit tests use only Node built-ins. Keep the repository root and its license when running the full test suite.

```sh
node build.mjs
node test/all.cjs
```

The builder creates a self-contained `index.html` from editable modules and local assets. To run the optional browser tests, install Chrome and make `playwright-core` available to Node. Then run `node test/browser.cjs`, `node test/booth.cjs` and `node test/handoffs.cjs`. These use isolated profiles and automated flight inputs.

To reproduce the abandoned transfer check, run `node test/booth-recovery.cjs`. For a timed rehearsal run `node test/booth-live.cjs 60`. The number is minutes. The rehearsal runs offline in two headless Chrome pages and finishes the last turn before exiting. It reports the build hash, browser, renderer, frame intervals, scores, handoffs and certificate download checks. Use a quiet machine and record the renderer when comparing runs. See the [trial protocol](spaces-the-limit/docs/booth-trial.md) for the separate in-person checks.

## Development and licensing

Open the `spaces-the-limit` folder in WebStorm to use the shared run configurations. The [WebStorm development log](spaces-the-limit/docs/jetbrains-workflow.md) records the refactoring, builds and test runs. The [AI workflow case study](spaces-the-limit/AI_SHOWCASE.md) describes the design iterations and automated checks.

The original game software is released under the [MIT license](LICENSE). See [asset credits and license notices](THIRD_PARTY_NOTICES.md) for artwork, recordings, tooling and third-party components.
