# Space’s the Limit
## How I made a rocket landing feel fair

**Best AI-Powered Workflow Story · Event Mini Game**

I started with a question for people walking past a booth. **How high can you go and still make it home?** I had experience shaping products and was a beginner at programming. I used Codex to build and test playable versions. I played them, called out where the controls felt wrong and decided what to keep.

### The first landing I couldn’t explain

In one early build I could apply thrust and watch the rocket hang in place. When we simplified braking, I could hold one button all the way down. I asked for one brake button that I had to tap and release. That got me making decisions again.

| RetroBurn prototype | Space’s the Limit booth |
| --- | --- |
| ![Pixel-art rocket after a 130 m flight](docs/showcase/retroburn.png) | ![NOVA ARM back at Pine Ridge with its daily rank](docs/showcase/landing.png) |
| My first version showed a score of 595 after reaching 130 m. | Spectators can follow a record in metres. This test flight reached 176,911.5 m and landed safely. |

### A fuel gauge that answers a question

Players could spend all their fuel chasing a record. I wanted them to see what the trip home would cost while there was still time to let go.

Codex helped turn that request into a [flight prediction](physics.js) and a [test pilot](test/booth.cjs). The game projects how high the rocket will coast if the player cuts thrust, estimates the fuel needed to land, and marks the reserve in cyan. The player still chooses when to release, correct drift and brake.

![Release cue with 32 percent fuel left and a predicted 26 percent landing reserve](docs/showcase/release.png)

Here the rocket is 50.5 km up and still climbing at 1,460 m/s. The test pilot waited five frames after the cue. It flew past the projected 162.4 km and came back safely. A second test held the button until the tank ran dry. That attempt earned nothing.

### What WebStorm caught

The game also grew to include Mars delivery, ISS docking and a Moon landing. For the booth, I wanted all four missions in one offline file. A clean checkout produced a different file even though all 52 flight and audio checks passed.

Codex traced the difference to line endings in six embedded modules and added a [regression test](test/build.test.js). Under my direction, Codex used WebStorm’s Rename refactoring across the [builder](build.mjs) and ran the shared checks. The Run console surfaced a stray digit in the edit. After the correction, the test confirmed byte-for-byte identical builds from Windows and LF sources.

![WebStorm Run panel showing the offline build comparison passing](docs/showcase/webstorm.jpg)

WebStorm screenshots copyright © 2026 [JetBrains s.r.o.](https://www.jetbrains.com/), used with permission. WebStorm and the WebStorm logo are trademarks of JetBrains s.r.o.

[WebStorm workflow log](docs/jetbrains-workflow.md) · [Shared run configurations](.run/)

### How can 26% be less than 26%?

At the edge of the recommended reserve, the tank and the landing estimate both read 26%. Holding thrust for just one more simulation tick turned the warning on while both numbers stayed the same.

Codex wrote a repeatable flight trace and ran it in WebStorm’s debugger. The variables showed that the actual fuel margin had gone from positive to negative in 8.33 milliseconds. Both gauges rounded up. I kept the flight rules intact and added **Short by <1%** for that case.

![WebStorm paused at the reserve boundary with the late flight data expanded](docs/showcase/reserve-debug.jpg)

The investigation also showed a way to reduce the work behind those gauges. On the climb, the game was simulating touchdown for every update even though players only needed the peak and reserve. Codex deferred the detailed braking prediction until manual recovery and checked the revised guidance against the full simulation. In a [controlled replay](docs/performance.md), the forecast took **86.9% less computation time** across 1,083 updates. The benchmark measures the guidance calculation alone.

### Rehearsing a queue with one developer

I used Codex to drive two offline Chrome windows through [20 consecutive handoffs](docs/booth-trial.md). Twelve sessions ended in safe flights, four in deliberate crashes and four were abandoned. All 20 handed over cleanly. The spectator screen could show a potential lead in flight, but only a safe landing changed the board.

The next question was what happens when someone walks away halfway to the Moon. A spacecraft could sit waiting for thrust indefinitely. Codex reproduced the stall, extended the existing inactivity timer to stopped spacecraft and tested that a pilot coasting between gates could keep flying. Another test forced a graphics interruption during ascent. The rocket had kept moving out of sight. It now waits for the pilot to resume after the view returns.

I also had Codex run an [accelerated event rehearsal in WebStorm](docs/jetbrains-workflow.md). All 324 replays matched their original flights. A separate check put 56 pilots through the same two browser tabs, tracking the standings and the renderer's resource counts.

One performance check nearly hid a two-second pause. Most frames looked fast, so Codex added the longest interval to the report. A Chrome profile pointed to shader setup. After switching to one engine light through ignition and landing, the first sampled launch rose from 20.9 to 56.7 FPS on the test laptop. [The measurements](docs/performance.md) include the slower first separation and the remaining variation between runs.

The same approach let me test a personal souvenir without collecting anyone’s photo. A [synthetic camera test](test/certificate.cjs) checked what happened when permission was refused or arrived after the next pilot took over. The certificate works with a mission patch either way.

![The completed flight with the pilot’s rocket, flag, rank and optional selfie control](docs/showcase/certificate.png)

### One safe landing, zero pilots

How could the spectator screen say **Booth live** and still miss a winning flight? I had Codex ask Junie Lite in WebStorm to review how the two screens share scores. Junie’s first explanation sounded plausible. A test showed the original game already handled that case.

Codex reproduced the failure by blocking storage in the spectator tab alone. The booth saved the score, but the viewer discarded the live copy because it assumed it could read the saved score. [Junie traced that decision](docs/showcase/junie-standings.jpg) and suggested a check to keep yesterday’s scores off today’s board. Codex implemented the fix. In two offline Chrome tabs, the spectator recovered two pilots after a reload and added a third at touchdown. [All 92 tests passed in WebStorm](docs/showcase/junie-regression.jpg).

These are automated flights. My next check is to watch first-time players try the same launch without coaching. I want to see when they decide to release the button, and whether they can tell me why.
