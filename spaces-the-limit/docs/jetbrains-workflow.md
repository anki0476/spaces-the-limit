# Space’s the Limit development log

Commit identifiers and the `pre-booth` tag below refer to the original development history. A source ZIP contains just the current files. You can rebuild the game and verify the packaged HTML directly with `node --test test/build.test.js` from the game folder.

## Five missions · Reviewing close calls

With 133 checks passing, I asked Junie in WebStorm to review all five missions independently. It read 16 files and ran eight searches. The request limited Junie to reading the game sources. Codex wrote the tests, implemented the fixes and ran the browser profiles. The profiler file visible in WebStorm’s change summary was a concurrent Codex edit.

| Before | After |
| --- | --- |
| [WebStorm run with 133 passes](showcase/audit-baseline.jpg) | [WebStorm run with 141 passes and no failures or skips](showcase/audit-after.jpg) |
| [Junie’s timing and contact findings](showcase/audit-findings.jpg) | [Junie’s ranking and rendering review](showcase/audit-review.jpg) |

### Which findings held up?

- **Earth, Mars, ISS and Moon.** A craft about 1 ms from contact could be credited with the full 8.33 ms of sideways motion. Four [edge tests](../test/flight.test.js) failed on the original build. The revised integrator uses the vertical crossing time for lateral velocity and position. The tests cover both edges, both directions and a final steering impulse.
- **Event Horizon.** A [browser test](../test/horizon-browser.cjs) repeated the same loss with both camera settings. Half a second later only the player without cinematics could retry. Now both can act after the same 0.45 s delay. The failure shot keeps playing until input and the clock carries through the retry. The successful finish celebration still plays after scoring.
- **Leaderboard.** Junie questioned a matched pro altitude that earned first place. The [published challenge](../README.md#beat-the-pro) requires a greater altitude, while daily ranks use landing precision to break ties. I kept that distinction and added a [spectator test](../test/event.test.js). [Time trials](../test/time-trials.test.js) and [rescue results](../test/horizon.test.js) also check duplicate flight IDs, identical names and shared ranks at displayed precision.
- **First-use stalls.** Junie identified scenes built on first draw. The [offline profile](performance.md#first-use-cost-from-the-pad-to-vesper) measures that cost and the tradeoffs of preparing them earlier.

### Timing limits

The race measures simulated flight time. A browser gap of one second advances both the simulation and its clock by at most 100 ms. I retained that cap so a stalled screen cannot send a pilot through the landing window with no chance to respond. This can make a slow machine run in slow motion. Compare scores on the same booth hardware. Nitro still uses the latest simulated meter value for the shift.

After the [audio startup check](performance.md#first-touch-and-audio-startup), I repeated the [WebStorm run on the final package](showcase/audit-final.jpg). All 141 tests passed. The separate Chrome scenarios exercise touch input, scoring and graphics outside the Node suite.

## Event Horizon · Reviewing Nitro timing with Junie

Codex ran **All game tests** in WebStorm and verified 133 passes with no failures or skips after the initial boundary fix. Junie, using GPT-6.1 Terra through JetBrains AI Ultimate in WebStorm, then reviewed the timing logic in read-only mode. Codex wrote the changes and ran the follow-up tests.

Junie flagged both rounding and input dispatch delays. A [Chrome regression test](../test/horizon-browser.cjs) supplies key presses at 1,000, 1,351 and 1,701 ms, with handler times of 1,100, 1,352 and 1,801 ms. The first pair incorrectly triggered ignition before the fix. The game now ignores the 351 ms pair and accepts the next 350 ms pair. Keyboard and pointer handlers pass the input event timestamp to the same comparison.

The [timing tests](../test/jump-drive.test.js) check four intervals at nine starting times for ignition, the red shift and the escape boost. The final command-line run of `node test/all.cjs` passed all 133 tests. The shift still checks the meter at the most recent simulation tick, so a stalled frame can affect what the player sees. The [escape profile](performance.md#event-horizon-escape-cost) checks another concern from the review.

## 20 December 2026 · Investigating a one-tick fuel warning

The tank and the landing estimate could both show 26% just as the game started warning the pilot. To distinguish a prediction error from rounding, Codex ran [Inspect landing reserve](../test/reserve-trace.cjs) in the WebStorm 2026.3.2 Node.js debugger. The script holds thrust up to the last tick that covers the recommended landing cost and advances one additional tick. It uses the same [flight integrator](../physics.js) as the game.

| State at the breakpoint | Tick 1,266 | Tick 1,267 |
| --- | ---: | ---: |
| Elapsed flight time | 10.55000 s | 10.55833 s |
| Fuel left in game units | 31.63750 | 31.50417 |
| Recommended reserve | 31.52804 | 31.53356 |
| Margin | +0.10946 | −0.02939 |
| Tank and reserve on the HUD | 26% and 26% | 26% and 26% |
| Guidance | Release | Risk |

![Debugger showing both margins and the expanded oneTickLate state](showcase/reserve-debug.jpg)

The **Threads & Variables** panel showed a negative margin before either integer changed. The [HUD](../game.js) now says **Short by <1%** if the pilot is below reserve and the rounded readings match. The physics, cutoff, scoring and actual fuel consumption are unchanged. The [regression test](../test/forecast.test.js) checks the transition and [the browser test](../test/flight-display.cjs) checks the wording.

### Reproduce the investigation

Open `spaces-the-limit` in WebStorm. The following [shared configurations](../.run/) use the project's Node interpreter. These runs used Node 22.20.0.

| Configuration | IDE action | Command-line equivalent |
| --- | --- | --- |
| Inspect landing reserve | Debug, expand `oneTickLate`, compare `marginBefore` and `marginAfter`, then Resume | `node test/reserve-trace.cjs` prints the readings without pausing |
| Profile flight guidance | Run to compare the full and HUD forecasts and collect V8 CPU samples | `node test/forecast-profile.cjs` |
| Stress test booth | Run the virtual event from 16:00 to midnight with standings and replay checks | `node test/event-day.cjs` |
| All game tests | Run after **Build offline game** to include every Node test and verify the packaged file | `node test/all.cjs` |

The [profile](performance.md) compares 1,083 identical flight states. WebStorm ran the script and displayed the results. Node's V8 profiler collected the CPU samples. The first **All game tests** run passed 89 tests from 13 files with no failures or skips. The separate browser scenarios use Playwright.

![WebStorm Run console with all 89 tests passing](showcase/all-game-tests.jpg)

### Offline verification outside the IDE

The rebuilt file was 9,809,630 bytes. The local booth at port 8176 served the same bytes. The SHA-256 for this build was `13d2a3db4509f8ac95d921b79b3ebe3bed90b8a8fbbb958b714e908421955ebd`.

| Chrome check | Observed result |
| --- | --- |
| [Flight display](../test/flight-display.cjs) | The warning distinguished a rounded tie from a larger deficit. The result screen and idle demonstration still worked. |
| [Spectator](../test/spectator.cjs) | The second window reconnected mid-flight, tracked the podium, excluded a crash and returned to standby. |
| [Booth rendering](../test/booth-profile.cjs) | All seven models rendered at each size. After warm-up the fixed-camera resource counts held steady across pilot changes. See the [measurements and limits](performance.md). |

Codex wrote the code and operated WebStorm for the fuel investigation. Junie’s later review covered spectator standings. The debugger, profile and test captures are original WebStorm screenshots. See the [screenshot credit](../AI_SHOWCASE.md).

## 20 December 2026 · Rehearsing an event

Codex ran **Stress test booth** through WebStorm's Node.js runner. It simulated eight hours of activity and verified every replay against the original flight. The [trial notes](booth-trial.md) separate the virtual clock from the browser tests of actual handoffs and graphics interruptions.

![WebStorm Run showing 324 flights, 189 ranked pilots, a midnight reset and exit code zero](showcase/booth-day.jpg)

One additional regression checks that a pilot can score with a callsign that expands during Unicode normalization. The next **All game tests** run passed **90 tests** with zero failures or skips.

![WebStorm All game tests showing 90 passes](showcase/booth-suite.jpg)

Codex ran the separate browser checks, profiled the launch and reran the 90 tests from the command line after the [engine light change](performance.md).

## 20 December 2026 · Reviewing the spectator feed with Junie Lite

The spectator screen could say **Booth live** and show **0 pilots** after a safe landing. In WebStorm 2026.3.2, Codex asked Junie Lite for a read-only review of [broadcast.js](../broadcast.js), [spectator.js](../spectator.js), [standings.js](../standings.js) and [booth.js](../booth.js).

Junie first suspected that a temporary leaderboard stayed on screen after the booth resumed saving scores. A [regression test](../test/spectator-heartbeat.test.js) passed on the original code. The viewer already cleared that leaderboard.

Codex isolated a different case. The booth saved a 4,000 m flight, but only the spectator had lost access to local storage. The test expected one pilot and got zero. Asked to trace that case, Junie located the discarded standings in the message handler and suggested checking the date before using the live scores.

![Junie Lite reviewing the spectator fallback and the midnight reset in WebStorm](showcase/junie-standings.jpg)

Codex wrote the fix and the tests. The viewer now keeps the latest standings broadcast by the booth. It uses them only for the current day when either screen lacks storage. When both screens have storage, saved scores take priority over delayed messages. Disconnecting clears the live copy.

| Check | Result |
| --- | --- |
| `node --test test/spectator-heartbeat.test.js` | All four checks passed, including the two new cases. A simulated midnight rejected yesterday’s board and accepted the first new score. |
| [Two offline Chrome tabs](../test/spectator.cjs) | With storage blocked only in the viewer, a reload recovered two ranked pilots. A third safe landing updated the live total to three. All three remained after restoring storage and reloading. |
| **All game tests** in WebStorm | 92 passed, 0 failed, 0 skipped. |
| **Preview on 8176** in WebStorm | The booth and spectator URLs both served the same 9,812,359 bytes as the rebuilt game. |

![WebStorm Run console showing 92 passes and exit code zero](showcase/junie-regression.jpg)

## 20 December 2026 · Preserving the playable campaign

The original four-mission game is saved in Git at `pre-booth` (`b81b681`). To inspect that version without replacing any current files, run `git archive --format=zip --output=pre-booth.zip pre-booth` from the repository root and extract the ZIP in a new folder. Open `spaces-the-limit/index.html` to play offline.

### What changed

Rebuilding the original game from a clean Git export changed the standalone file even though the 52 flight and audio tests passed. Six embedded scene modules had mixed line endings. The build encoded those differences into the offline page.

Codex compared the modules, added a [regression test](../test/build.test.js) and reproduced the failure with Windows and LF versions of the same sources. The [build script](../build.mjs) now normalizes text before encoding and sorts modules by filename. Commit `4724728` contains the fix, test and rebuilt game. The only changes in the packaged game were line endings in six modules. The controls, flight calculations, audio and artwork stayed the same.

### Command-line verification

Codex used Node.js 22.20.0 to rebuild the game and run the suites. All 53 tests passed both in the working folder and in a clean export of `4724728`. The rebuilt file matched the committed game and the local preview byte for byte.

A separate offline Chrome run of `node test/browser.cjs` completed Altitude Run, Mars delivery, ISS docking and Moon landing, then confirmed saved progress after a reload. These were automated flights.

To reproduce the source change from the repository root, use `git diff pre-booth 4724728 -- spaces-the-limit/build.mjs spaces-the-limit/test/build.test.js`. The SHA-256 of the rebuilt `index.html` at that commit was `2938c84ce5a2683cc04195deee5446713b9bb2ad3ca37f2f50cf4d09c6f06b1c`.

### WebStorm verification on 20 December

Codex operated WebStorm 2026.3.2 with the `spaces-the-limit` folder open. In [build.mjs](../build.mjs), WebStorm’s Rename refactoring changed `read` to `readNormalizedText` at the declaration and all 11 call sites. The name makes it clear which inputs get line-ending normalization before embedding. Audio and image files still use raw bytes.

The Run console caught a stray digit in the declaration during the edit. After correcting it, Codex checked the Git diff against the intended rename and reran the build and tests in WebStorm.

| WebStorm run | Verified result |
| --- | --- |
| Build offline game | Exit code 0. The 8,923,493-byte game matched the SHA-256 above. |
| Flight and audio tests | 52 passed, 0 failed, 0 skipped. |
| Verify offline build | 1 passed. Windows and LF inputs produced identical output. |
| Preview on 8176 | A separate local HTTP check returned 200 and matched the file byte for byte. The server was stopped afterwards. |

The IDE screenshots and source patch are kept locally. Some screenshots show machine-specific paths.

### Running the checks again

Open the folder containing `build.mjs` in WebStorm. Choose the local Node.js runtime if prompted. The [shared run configurations](../.run/) use the project folder as their working directory.

| Run configuration | What it does | Equivalent command |
| --- | --- | --- |
| Build offline game | Regenerates the self-contained `index.html` | `node build.mjs` |
| Flight and audio tests | Checks mission logic, radio cues and applause | `node --test --test-reporter=spec test/flight.test.js test/radio.test.js test/applause.test.js` |
| Booth competition tests | Checks rankings, spectator messages, gap calculations and reset timers | `node --test --test-reporter=spec test/standings.test.js test/event.test.js` |
| Verify offline build | Compares two temporary builds byte for byte by SHA-256 | `node --test --test-reporter=spec test/build.test.js` |
| Preview on 8176 | Serves the built game at [localhost](http://127.0.0.1:8176/) until stopped | `node serve.mjs` |

### Booth checks on 20 December

Codex selected **Booth competition tests** in WebStorm 2026.3.2 and ran the shared configuration. The Run panel reported 11 passed, 0 failed, 0 skipped and exit code 0. A local screenshot records the result. The [two-window checks](../test/spectator.cjs) and [20 consecutive handoffs](../test/handoffs.cjs) ran separately in Chrome from the command line.
