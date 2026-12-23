# Space’s the Limit · Event Horizon

Engineer Mira’s engine failed on Nix. Her last signal came from a shelter on the south ridge, where the pull of the black hole Vesper is breaking the ice apart. Land beside the blue lights, wait for Mira to board and fly both of you out.

## Play

Open [the standalone game](index.html) in a WebGL 2 browser. For the local links below, run `node serve.mjs` from this folder.

- [Full mission](http://127.0.0.1:8176/?mission=5) starts at Pine Ridge.
- [Practice from Earth orbit](http://127.0.0.1:8176/?mission=5&practice) starts at the jump drive.
- [Practice at Vesper](http://127.0.0.1:8176/?mission=5&practice&flyby) starts before the debris fields.
- [Practice the landing](http://127.0.0.1:8176/?mission=5&practice&landing) starts on the way down with 78% fuel and includes the pickup and escape.
- [Practice the disc escape](http://127.0.0.1:8176/?mission=5&practice&disc) starts with Mira aboard as Vesper catches the lander.
- [Practice the return jump](http://127.0.0.1:8176/?mission=5&practice&home) starts after the disc escape.
- [Practice the Earth landing](http://127.0.0.1:8176/?mission=5&practice&earth) starts in orbit above Pine Ridge.

## Fly Altitude Run

Hold Space to climb, release to coast and tap to brake. A/D controls sideways drift without using landing fuel.

## Fly the rescue

1. **Get to Vesper.** Match the tilt target. At 100 km let go of thrust, then tap Space again when the marker enters the cyan band to detach the payload. Recover the booster. In orbit, double-tap Space or the thrust button to ignite purple nitro. The bar drains from right to left in 2.6 seconds. Double-tap again so your second press lands inside the red band (18–32% remaining). Aim for 25% for the quickest acceleration. Each pair must be within 350 ms. A miss recharges the drive in 0.85 seconds and you can try again. At 100% jump speed the portal opens. Press Space to skip the six-second flight. Transit uses no lander fuel.
2. **Cross the debris fields.** You have **35 seconds from arrival to touch down safely**. Use A/D, the arrow keys or the touch arrows to keep the white diamond inside the brackets at each of three crossings. A miss costs 6% fuel and speed. Hold Space for speed, then coast through the final approach to save fuel. Release before final descent.
3. **Land beside the shelter.** At 72 m, take control. Vesper pulls right with changing strength. Use short bursts of left thrust to counter it. Hold Space at **Brake now**, release at the cue and pulse again as needed. Touch down within 4.4 m of center at 4 m/s or less vertically and 2.7 m/s or less sideways.
4. **Pick up Mira.** The jets lock while she crosses the pad and climbs aboard. This sequence counts toward your race time but uses neither deadline. Vesper tears two covers and a telemetry fin from the lander. These losses are cosmetic. Release Space before the next burn. There is no refueling on Nix.
5. **Clear Nix.** You have **20 seconds from hatch closure to clear 500 m**. Hold Space and follow the moving brackets. Poor alignment wastes thrust. The orange marker estimates the fuel for an aligned climb. Once **Coast available** appears, momentum can carry you past the ridge. For a faster climb, double-tap thrust once and hold the second press. This optional boost uses 1.8 times the normal thrust and fuel flow for up to two seconds.
6. **Escape the disc.** Vesper catches the lander above the ridge. Release thrust. At three seconds you'll hear two rising notes and see **Double-tap now**. You have **four seconds** to press Space or tap the thrust button twice within 350 ms. Both presses must come after the cue. Vesper pulls harder the longer you wait. This emergency charge works even with the main tank empty.
7. **Steer through the plasma.** The purple jet fires until the charge is spent. Use A/D, arrow keys or touch to keep the diamond between the brackets. Staying aligned shortens the escape.
8. **Jump home.** Double-tap for purple Nitro, then double-tap again in the red band. The jump drive has its own charge. The portal opens at full speed and the lander emerges above Earth with Mira aboard.
9. **Land at Pine Ridge.** Release Space during reentry. At 68 m, the landing jets unlock with a separate fuel reserve. Steer left to bring the diamond inside the brackets. Brake with Space when prompted, release as you slow down and tap as needed. Touch down within 4 m of the pad center, at 5 m/s or slower with no more than 3 m/s of sideways drift.

Miss the landing deadline and Mira is swept away. Miss the climb deadline and Vesper captures both crew members. Miss the emergency burn and **Retry disc** takes you straight back to the plunge. A failed Earth landing lets you retry from Earth orbit with Mira aboard. The checkpoint restores the original fuel and countdown while the race clock keeps counting.

Near Vesper, pulses of gravity pull the lander sideways, fracture Nix and shake the camera. Turn off cinematic cameras or use your device's reduced motion setting for a steady view. Mission Control calls break up under interference. Read the captions for any missed instructions.

## Race and retry

Select **Other missions → Event Horizon** in the [booth](http://127.0.0.1:8176/?booth) to race for the daily podium. A [spectator window](http://127.0.0.1:8176/?spectator) in the same browser profile follows along. Only a full rescue scores. The lowest T+ time wins. Ties share a rank to the hundredth.

The race clock includes booster recovery, Nitro attempts, six seconds per portal crossing even if skipped, boarding, the disc escape, Earth reentry and retries. A retry restores the fuel from the checkpoint. If reserves were too low, the retry starts earlier. **R** restarts the selected flight. **P** pauses. Practice flights never set records.

Times from earlier versions that ended at 500 m or at the disc stay separate from the round trip. The spectator screen shows the record flight's disc escape and Earth touchdown. In the full replay, the slow-motion shortcut follows the landing for the current leg.

## Simulation and testing

Nix, Vesper and the jump drive are fictional. A 120 Hz arcade model combines local gravity, changing lateral acceleration, propellant use and a heavier ascent after pickup. The 500 m escape corridor stands in for a much longer flight. The Earth clock is a dramatic time-dilation effect. The race uses T+. Mira’s transmissions are text. The game reuses its existing Mission Control clips.

Run `node build.mjs` to rebuild and `node test/all.cjs` for the automated suites. With Chrome and Playwright Core available, run `node test/horizon-browser.cjs` for offline flights, `node test/horizon-radio.cjs` for the radio mix and `node test/horizon-trial.cjs` for booth, podium and spectator checks. Set `CAPTURE=1` to save frames or audio. Use `PORTRAIT=1` for a phone viewport in the flight test.

See [license](../LICENSE) and [asset notices](../THIRD_PARTY_NOTICES.md).
