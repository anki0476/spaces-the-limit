# Altitude Run booth trial

## Offline checks · 21 December 2026

Build `35574482cf7f` passed 94 tests and the four offline browser missions. The automated pilot in [the booth test](../test/booth.cjs) followed the visible cues and landed a 176,911.5 m flight. The [handoff test](../test/handoffs.cjs) covered 20 resets including 12 automatic handoffs. The [certificate test](../test/certificate.cjs) used a synthetic camera feed.

The accelerated endurance test completed 56 more turns. It ranked 48 safe landings and rejected eight deliberate crashes. After two rotations of the seven designs, the renderer stayed at 387 geometries, 19 textures and 36 shader programs through rotation eight. The player page held 437 event listeners. Its collected JavaScript heap went from 19.80 to 20.17 MiB as the board grew. These are sampled resource counts.

### One hour with live rendering

The [recorded session](booth-session.json) lasted **60 minutes 36 seconds** on one Windows laptop with AMD Radeon graphics. Two headless Chrome pages ran offline at 1280 × 720. The test used the browser’s normal animation clock. The pilot was automated. The run included the last handoff after the hour expired.

| Behaviour | Result |
| --- | --- |
| Scoring | 81 flights. All 65 safe returns ranked. All 16 deliberate crashes were followed by retries and earned no score. |
| Handoffs | 44 manual and 21 automatic. The test checked for a fresh callsign and session ID, full fuel, empty controls and flag, no selected rocket and a matching spectator name. |
| Spectator and persistence | 10 reloads of both pages. The board retained the expected scores and the spectator showed the expected pilot count. |
| Certificates | 17 PNG downloads completed and were discarded. No camera was opened. |
| Errors | No page exceptions, browser console errors or failed assertions. |

The median of the 81 per-flight median frame gaps was **18 ms**. The median of their 95th percentiles was **32 ms**. The worst gap was **1,695 ms**. For the ten first attempts following a reload, the median of the individual worst gaps was **625 ms**, compared with **81 ms** for other turns and retries after the opening flight. The laptop was also recording footage and running separate checks during parts of the hour. These timings describe this session only.

For a booth, use **Next pilot** between turns. In a small follow-up, the first attempt and the first attempt after a reload had maximum gaps of 754 and 618 ms. Letting one complete attract sequence play before each reduced those two measured gaps to 158 and 127 ms. One later attempt still had a 590 ms gap. With normal motion and cinematics enabled, allow about 75 seconds before the first visitor and press Space to wake the booth. Recheck on the intended physical displays.

The JSON contains anonymous test numbers only. Each flight records the intended burn duration in seconds, outcome, altitude score in metres, duration from countdown through result, callback counts and interval statistics. Handoff totals are cumulative. Elapsed times are rounded to whole seconds.

### Repeating the test on the browser clock

Run `node test/booth-live.cjs 60` with Chrome and `playwright-core` available. The [test](../test/booth-live.cjs) loads the packaged game into a clean pair of offline pages, uses the browser’s animation clock and finishes the last turn after the requested minutes. It cycles through seven rockets, holds thrust too long on selected attempts, retries, downloads certificates without camera access, alternates handoffs and reloads both pages every sixth turn. Generated test downloads are discarded. Each line of output is a JSON record.

The frame intervals describe gaps between animation callbacks during a flight. A pause in input or rendering can matter even when the median looks good. Compare the long intervals as well as the median. A headless browser test cannot measure how a physical second screen feels or how easily a newcomer can play.

## Event rehearsal · 20 December 2026

**Eight hours on a simulated clock.** WebStorm ran [event-day.cjs](../test/event-day.cjs) from 16:00 to local midnight in two-minute slots. Of 240 slots, 24 ended in an idle timeout and 216 pilots flew. There were **324 flights**, including 108 retries. With 243 safe returns and 81 deliberate crashes, 189 distinct pilots earned a place. The checks rejected duplicate score posts, compared the spectator's standings with the player's and verified each recorded replay against the original end state.

The simulation stepped through 1,366,821 physics ticks for the flights. The in-memory substitute for storage peaked at 66,187 bytes when the keys and values were encoded as UTF-8. At midnight the names, standings and replay cleared. The date on the old anonymous target kept it out of the new day. This run exercises logic and virtual deadlines. It does not establish eight hours of continuous rendering or measure browser storage quotas.

**One uninterrupted pair of Chrome tabs.** The [browser endurance test](../test/booth-endurance.cjs) cycled through all seven models eight times without a page refresh. It used isolated offline tabs, reduced motion, a stepped clock, real key events dispatched by the test and sampled WebGL frames. All 56 handoffs started a new pilot with full fuel, clean input and an empty flag. The spectator followed each change. The board ended with exactly 48 ranked pilots after 48 safe flights and eight deliberate crashes.

In build `53208dce21aa`, before the light optimization, the main renderer reported **387 geometries, 19 textures and 47 shader programs** after the second and every subsequent rotation. The number of listeners stayed at 437. The player tab's JavaScript heap after forced collection went from 20.23 MiB after 14 pilots to 20.56 MiB after 56, while its board grew from 12 names to 48. This is a short sample of retained objects. GPU memory in bytes and full-day thermal behavior remain unmeasured.

### Failures reproduced and fixed

| Problem | Regression check |
| --- | --- |
| A pilot could leave a spacecraft waiting forever at departure or after braking to a stop. | [Recovery](../test/booth-recovery.cjs) checks Mars, ISS and Moon. A warning appears after 70 seconds, Stay buys more time and an abandoned craft resets at 90 seconds. A very short thrust can also leave a probe moving for more than three minutes. The test covers this slow drift on all three routes, the final approach, normal coasting, held steering and a renewed burn. |
| Seven Devanagari QA letters passed the input limit, then became 14 UTF-16 units after normalization. The board discarded the flight. | [Standings](../test/standings.test.js) and the browser recovery test verify the name survives the hangar, spectator feed, safe touchdown and reload. |
| During a graphics reset the flight could continue invisibly. | [Graphics interruption](../test/graphics-loss.cjs) forces a WebGL context loss during ascent. Time, altitude, peak and propellant stay fixed even if the pilot attempts to resume early. The restored game waits for input and the pilot can land and score once. |
| The booth saved a score, but a spectator without storage access showed zero pilots. | The [two-tab test](../test/spectator.cjs) blocks storage in the viewer, reloads two scores and follows a third landing. [Message tests](../test/spectator-heartbeat.test.js) cover delayed updates, disconnects and the daily reset. |

Run these from the game folder. Only the first command runs entirely in Node. The other checks need Chrome and `playwright-core`.

```sh
node test/event-day.cjs
node test/booth-endurance.cjs
node test/booth-recovery.cjs
node test/graphics-loss.cjs
node test/spectator.cjs
```

[WebStorm run captures](jetbrains-workflow.md) · [Renderer benchmark](performance.md)

## Automated checks on 20 December 2026

The [handoff test](../test/handoffs.cjs) drove the real game and spectator windows in a fresh Chrome profile. Both pages loaded the packaged HTML from disk under one origin with networking disabled. The test stepped the simulation clock, so these results measure behavior and state changes. They do not measure real visitor speed or event hardware performance.

| Check | Observed |
| --- | --- |
| Consecutive pilot changes | 20 of 20 passed, including 12 automatic resets |
| Sessions ending with a safe flight | 12 |
| Deliberate crashes | 4, with no changes to the board |
| Abandoned sessions | 4 across flag selection, focus loss and pause, the hangar and the leaderboard |
| Extra attempts | 2 in one session. The lower score retained the prior record and the better score replaced it. |
| Held launch key, touch launch, idle coast and Stay | Passed |
| Browser refresh and simulated local midnight | Standings survived reload and expired on the new day |

The [spectator test](../test/spectator.cjs) reloaded the viewer during a potential record, checked the committed standings before and after a safe landing, and followed a failed challenger through handoff and disconnection. A separate local server check opened the viewer first, confirmed both responses matched the offline build and verified the live callsign, reload and rocket change with external requests blocked.

Early checks found an invalid placeholder model when the viewer opened without a pilot and incorrectly sized podium canvases. The standby view now uses Pioneer, and the podium canvases fit their parent platforms in both orientations.

The silent [recording script](../test/record-booth.cjs) switches between the two real views. In the sample recording NOVA returned safely from 118,068.8 m. ORBIT then took the lead with 185,599.0 m. The recording accelerates both flights and the final countdown. All these scores belong to an isolated test profile.

### Certificate and benchmark follow-up

The [certificate check](../test/certificate.cjs) used two isolated offline Chrome windows. An automated pilot landed at 117,408.7 m. The test selected that flight as the benchmark in host view. A second pilot reached 185,599.0 m and landed safely. The spectator prompt changed from a provisional challenge to a win. These test pilots have no affiliation with a pro team.

A lower retry kept the earlier rank while printing its own lower peak and new flight number. The browser downloaded a PNG with the destination patch, then one with a synthetic camera image. Permission refusal, retake cancellation, photo removal and a delayed permission response after idle reset all passed. No physical webcam or external share target was used. The [campaign check](../test/browser.cjs) verified the certificate preview and download readiness for all four missions. The [booth check](../test/booth.cjs) verified that a failed retry did not offer a certificate.

## Five first-time players

Open the [operator dashboard](http://127.0.0.1:8176/?operator) in the same browser profile as the booth. Use **Next pilot** after each turn. The session log and CSV give the attempt number of the first safe Earth return, flight count and turn duration from first input. The CSV also distinguishes a replay view from another launch. Measure any hesitation **before the first input** separately. Add it to the recorded time to ignition when comparing against the ten-second target. Record unaided launches and questions yourself. Automated test flights are excluded from the table below.

**Deferred.** No participant data has been collected. For a future trial, use a fresh browser profile. Load both views, then leave the player window focused. Show each newcomer the same pad. Give just one prompt.

> How high can you go and still make it home?

Start timing when the pilot can see the controls. Record the first launch attempt, first safe landing if any, and time until a fresh pilot is ready. Count a replay only when the pilot initiates it. Note the first visible hesitation or request for help. Keep the notes anonymous.

| Pilot | Seconds to launch | First safe attempt | Turn including reset (s) | Replay | First hesitation |
| --- | --- | --- | --- | --- | --- |
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |
| 4 | | | | | |
| 5 | | | | | |

Aim for at least four unaided launches within ten seconds, three safe landings within three attempts and a median first turn under 90 seconds. Review the most frequent hesitation before changing controls or physics. Record any changes and test with new players.
