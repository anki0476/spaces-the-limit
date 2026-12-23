# Space's the Limit · Pine Ridge

Open **index.html** in a WebGL 2 browser. This file includes all game code, models and artwork for offline play. For the local preview run `node serve.mjs` from this folder and open [Pine Ridge](http://127.0.0.1:8176/). Records are saved per browser and origin. A file and a server URL may have different records.

Read the [AI workflow case study](AI_SHOWCASE.md) for the original prototype, WebStorm evidence and offline checks. The [architecture diagram](ARCHITECTURE.md) explains how a flight becomes a score. The [benchmark report](docs/performance.md) covers guidance, rendering and spectator updates.

## Altitude Run at a booth

Open [the booth](http://127.0.0.1:8176/?booth) on the local server or append `?booth` to the offline file URL. Altitude Run is the default. **Other missions** opens the time trials. Each mission has its own daily leaderboard.

1. Use the suggested callsign or enter up to 12 characters and press Enter. A country flag is optional. The camera zooms in on the hull as you type or browse flags. Escape cancels a preview.
2. Press Space or select **Choose your rocket**. Use the arrow keys to browse, then press Space on a model or select **Equip rocket**. All seven models fly the same. The truck carries the pilot’s rocket to the pad. Select **Skip to pad** or press Space, Enter or Escape to skip. With cinematics disabled the rocket goes straight to the pad.
3. The same button now says **Hold to launch**. Hold it or Space through the countdown and keep holding to climb. In Altitude Run, release at the amber cue to save landing fuel. On other missions follow the tilt target to 100 km.
4. Follow the illuminated arrows with A/D, the arrow keys or touch. Tap the brake once per prompt and release between taps. Only safe returns score.
5. Retry with the same pilot and rocket, or return to the booth to switch missions. To change a selected model, open **Other missions → Rocket hangar**. **Next pilot** on the result screen and **New pilot** on the pad or while paused both start a fresh session. Escape or P pauses a flight. R resets the flight for the current pilot.

### Operator dashboard

Open [Operator](http://127.0.0.1:8176/?operator) alongside the booth on the same computer, browser profile, host and port. Alternatively, launch [the host booth](http://127.0.0.1:8176/?booth&host) and choose **Settings → Operator dashboard**. Use one player window. The dashboard runs without a network or WebGL. The host link is a convenience. Anyone using the same browser profile can view the report.

- Each ignition counts as a flight. A checkpoint retry stays in the original flight. Campaign runs, attract mode and playback cannot start a session.
- A session begins at the first booth input and appears in the report after launch. A handoff or page exit closes it. Open sessions are excluded from average duration. Use **Next pilot** between visitors.
- **Safe landings** counts actual Earth touchdowns, including booster recoveries. A midair restart has no touchdown. The CSV separately reports mission completion, failure, abandonment and checkpoint retries.
- **Replay rate** measures sessions with two or more launches. The replay view count measures distinct flights reviewed by their pilots. Watching an automatic highlight or leaderboard replay does not raise either figure.
- Select the day of the session’s first launch to see hourly activity, mission popularity and turn timings. **Export CSV** saves one row per ignition. Times and dates are local. No names, flags, photos, persistent player identifiers or flight paths enter this report.

The booth prunes reports older than seven calendar days on startup and day changes. If browser storage is blocked, keep the booth and dashboard open and export before closing. Existing leaderboard entries do not backfill sessions.

### Graphics and reduced motion

Open **Settings** in the game or the gear on the booth pad. **Auto** starts at High. Sustained frame drops lower the quality and consistent fast frames restore it. Choose **Low**, **Medium**, **High** or **Ultra** to lock a preset. Ultra is opt-in. The 3D resolution, contact shading and shadow refresh rate change independently of the HUD, physics, fuel and timer.

**Reduce motion** steadies the menus, makes hangar changes immediate, skips the rollout and transit sequence, and reduces camera movement and shake. The operating system's reduced motion preference also enables it. The race clock still charges the full interstellar transit. Reverting the setting restores the previous camera preference.

### Race the previous pilot

Finish one **Altitude Run**, then choose **Next pilot**. The next player can leave **Race ghost** on or switch it off at the pad. The ghost uses the last completed run from the previous pilot, including a crash. A restart midway through a flight does not replace it. Retrying as the same booth pilot keeps the same opponent. The standard campaign keeps a separate ghost of your last Altitude Run.

The transparent blueprint flies alongside you, replaying the actual model, thrust, steering and brake taps from ignition onward. A small visual gap keeps identical paths readable and closes at touchdown. The camera compresses distance at high altitude. The two lines under the ghost’s name show its altitude in blue and yours in white. The gold tick marks its engine cutoff altitude, then your braking zone on final approach. Watch the readout if the other rocket goes out of frame.

The highest safe altitude wins. The same pad and speed tiebreakers apply as on the leaderboard. A ghost cannot collide with your rocket, spend your fuel or post a second score. Turning the ghost off hides your opponent. Each completed run still sets up the next race.

The browser keeps one recording per mode on this device and origin. It contains the local day, callsign or rocket name, model and flight inputs, including short taps, at 120 steps per second. Use a nickname. Recordings expire on the next day’s pad and stay in memory only if local storage fails. A score set before the recorder was installed has no replay.

### Read the pilot skill report

Select **Pilot skill report** after any flight. Altitude Run plots your altitude over active flight time in gold and the ghost in dashed blue. The dots mark engine cutoff. These measurements are for feedback only.

| Measurement | How to read it |
| --- | --- |
| Brake reaction | Time between crossing the braking altitude and the first pulse, labelled early or late. This measures in-game timing. |
| Landing precision or docking alignment | 100% at centre, falling linearly to zero at the edge of the pad or port. |
| Fuel management | Fuel saved at cutoff divided by the planned landing reserve, capped at 100%. Other stages show remaining fuel. |
| Wind correction or drift control | Percentage of the manual approach spent both inside the target width and within the horizontal speed limit. |
| Touchdown, impact or closing speed | Vertical speed at contact compared with the safe limit for this destination. |

The report leaves unavailable readings blank or marks the missed event. On multi-stage missions it measures the final approach attempted. Opening it gives a booth visitor up to 90 seconds of inactivity before handoff. Close it with Escape or the close button.

### Run the booth on two screens

Start `node serve.mjs` once. On one computer, open [Booth](http://127.0.0.1:8176/?booth) and [Spectator](http://127.0.0.1:8176/?spectator) in separate windows of the **same browser profile**, using the same host and port. Put them side by side or move the spectator window to another monitor. Keep the player window focused for flight. The local server and both windows work without internet access.

The read-only display follows the booth’s current mission, pilot and rocket. It shows fuel, the live altitude or mission time, the target and the top six daily places. The board changes only after a successful finish. The display can reopen mid-flight. It returns to standby when the booth closes. Live updates use BroadcastChannel, so use one player window and a modern browser with WebGL 2. Live flight positions stay in memory. The standard campaign keeps its own personal records.

### Flight replay

Choose **Replay** on a successful result in any mission. The timeline starts at ignition and includes checkpoint attempts. Drag to seek, use the arrow keys to skip five seconds, or press Space to pause and resume. Switch between **Cinematic**, **Onboard** and **Ground track**. The tracker follows the payload in transit and watches from the destination on final approach. Handoffs and the portal use the shared cinematic shot. **Touchdown** or **Docking** jumps to the final approach at quarter speed. In Event Horizon, the shortcut switches from **Nix landing** to **Earth landing** once you clear the disc. Escape returns to the previous screen.

In the booth, **Replay leading flight** opens the current daily winner from the mission leaderboard or the leading pilot’s details. Only newly recorded flights have replays. Each mission keeps one winning recording locally in IndexedDB, replaced when a new leader takes first place. If storage is unavailable it stays in memory for this session. The recording includes the rocket design, markings and flight state. It contains no certificate photo. Playback cannot submit scores or replace the ghost.

The spectator window automatically shows a half-speed highlight when a new leader lands, docks or completes the rescue. The podium stays visible. Starting the next attempt interrupts the highlight. While watching a replay the player’s result timer is suspended. A paused or finished replay has the usual 90-second booth inactivity limit.

### Results and handoff

A result shows altitude, touchdown speed, pad error, best score, rank and the gap to the next place when there is one. Hold to retry with the same pilot or select **Next pilot** immediately. After 20 seconds on the result screen the booth returns to a fresh Altitude Run. **Stay** cancels the imminent reset and gives the player 90 seconds. A new pilot clears the current identity, design, flight, inputs and audio while keeping the operator’s preferences and daily records.

Abandoned setup, leaderboard, pause and booster handoff screens reset after 90 seconds of inactivity. The same timer covers a spacecraft waiting to depart, stopped or drifting so slowly that traversing its current gate interval would take more than 70 seconds. A warning appears for the last 20 seconds. Select **Stay** or use the flight controls to keep flying. Holding a control, ordinary coasting and rocket transport are exempt. These timeouts apply only to the booth.

If the browser loses its 3D graphics context during flight, the game pauses. Wait for the image to return, then resume with **P** or the on-screen control. The ordinary booth pause timeout still applies.

After 30 seconds on a fresh, untouched booth pad, a 60-second loop begins. The first seven seconds feature today's leading rocket and record, or the 100 km opening target if there is no record. A one-second close-up shows the pad water jets before ignition. The next 37 seconds follow a rocket marked **PINE RIDGE** through launch, satellite deployment, atmospheric reentry and booster recovery. The last 15 seconds show the Event Horizon jump, the approach to Vesper, Mira's rescue on Nix, the Nitro escape and the return to Pine Ridge. This silent 3D preview runs independently of player flights, ghost recordings, scores and the spectator display.

Reduced motion or disabling **Rollout & flight cameras** keeps the invitation on the pad. Tap the screen or press Space at any point to return to setup. That first input wakes the booth without starting a launch.

On a successful Altitude Run, the result compares your altitude with your previous best when available and highlights any rise in daily rank. Pad accuracy or docking alignment measures horizontal position, from 100% at centre to 0% at the edge of the allowed range. Speed and drift still matter for a safe landing. After a hard landing, check the advice about fuel and the timing of your brake taps before retrying.

### Flight certificates

After a safe landing or docking, select **Flight certificate** on the result screen. The [sample PNG](docs/showcase/example.png) shows the pilot’s selected 3D rocket, callsign, optional flag, maximum altitude, final pad or port offset, touchdown or docking speed, remaining fuel, flight number and local date. The booth shows the current flight’s score and the pilot’s daily rank at finish. Time trials show mission time in place of maximum altitude. Rank follows the pilot’s best score, even on a slower retry.

Keep the destination patch or choose **Add selfie** and **Take photo**. The game requests video only after that first click. Use the local server or HTTPS for camera access. You can retake or remove a photo. **Download PNG** works offline, including when the camera is blocked. **Share** appears when the browser supports sharing image files. On a shared computer the download goes to that computer. Use a private destination for sharing and clear any saved files between visitors.

The game keeps selfies in memory, outside local standings and the spectator feed. Closing the card or resetting clears the image. The certificate uses the 90-second booth inactivity timer. Closing it returns to the result timer.

### Beat the Pro

The optional daily challenge starts off. Have a participating pro complete a safe Altitude Run. On the same computer and browser profile open [Host view](http://127.0.0.1:8176/?booth&host), select **Leaderboard**, and select the pro’s actual flight. Confirm the pilot and permission to display the result, then choose **Set pro target**. Switch back to [the player booth](http://127.0.0.1:8176/?booth) before handing over the station. The host URL exposes local controls and provides no authentication.

The benchmark is fixed at launch. A visitor must exceed that altitude and land safely. Matching the height, winning a landing tiebreaker or crashing after flying higher cannot earn the **Pro beaten** distinction. Daily ranks still follow the ordinary rules. The spectator view and player prompts follow the attempt. A winning certificate also shows the achievement. To change or stop the challenge, return to a pilot’s flight record in host view and pin another verified flight or choose **End challenge**. It expires at the local day change.

### Daily leaderboards

Switch missions with the tabs or left and right arrows. Altitude Run ranks safe flights by height. Each other board ranks successful flights by the **shortest T+ time**, displayed as minutes, seconds and hundredths. Equal hundredths share the same rank. Only the fastest run in each pilot session stays on that board, along with its rocket and flag. A host can pin a verified time in each mission. Beat that time to beat the pro.

Time runs from ignition through booster recovery to touchdown, docking or a safe return to Pine Ridge with Mira. The clock includes the handoff, failed attempts and waiting for a checkpoint retry. Rollout, countdown and paused time are excluded. A full launch restart starts a new attempt. A failed flight never replaces an existing record. The campaign shows personal bests on the mission selector separately from the daily booth records.

**Flying a faster time**

1. Match the cyan tilt target during powered ascent. A closer match preserves more cruise speed.
2. At 100 km, let go of Space or the on-screen thrust control. This arms separation. Tap Space or **Separate** when the marker crosses the cyan band. It reaches the center after 1.6 seconds. The clean window extends 0.18 seconds each side. Waiting consumes no fuel. Early and late taps cost time while the flight stabilizes. If you miss the window, a backup fires at 3.2 seconds.
3. Fly through the center of each ring. An edge crossing loses speed and lowers the speed available on the next leg. A clean crossing restores the available speed, then thrust accelerates the craft. Brake before capture and finish safely.

Select a pilot to inspect their tilt match, separation timing, ring accuracy and retries. These explain the time on the clock. No additional points or time adjustments are added after the flight.

Run `node --test test/time-trials.test.js` to compare flight paths, release timing and checkpoint retries. Run `node test/time-trials.cjs` with Chrome and Playwright Core to check a complete two-window time trial, a missed gate, a retry and a pro benchmark in an isolated offline profile.

Select **Leaderboard** (the trophy on small screens), the target on the pad or the rank on the results screen. The three leading pilots appear on the podium. Scroll for every other pilot, or select **You** to jump to your own record. Select any name to see that flight’s rocket, callsign, flag and telemetry. **Inspect markings** zooms in on the hull. Use the arrows to browse pilots and Escape or Back to return.

The opening target is 100 km. Every safe Altitude Run counts, including a flight below the target. The highest peak in metres wins. At the same tenth of a metre, the smaller distance from pad centre wins, then the slower vertical touchdown speed. Both tiebreakers use three decimal places. Exact ties share a rank, so two pilots tied for first appear as T1 and the next pilot ranks third. The three podium positions show the first three pilots even when a tie extends into the list.

Each pilot session keeps its best landing and the rocket markings from that flight. A retry can improve that entry. A crash cannot change it. **New pilot**, **Next pilot** and reloading start new sessions, even if a callsign is reused. Flight IDs prevent duplicate saves. Sessions do not verify human identity.

The board works offline and updates across tabs on the same browser profile and origin. Keep the booth on one computer and use the same address throughout the event. Local storage keeps the callsign, optional flag, model, flight statistics and random session and flight IDs separately from campaign saves. The board resets at local midnight or the next time it opens. A best altitude saved by an earlier build can still set the day's target but lacks a pilot record. If browser storage is unavailable, the board shows **Memory only** and lasts until reload or close.

## Rocket hangar

Open **Rocket hangar** on the title screen or before choosing a mission. You can also use the [direct hangar link](http://127.0.0.1:8176/?hangar) on the local server. Pick a thumbnail or use the left and right arrow keys. Pioneer is the original rocket. Swift, Atlas, Aurora, Ember, Helix and Vega are the six new designs.

Choose any of 250 country and territory flags or **No flag**. Give the rocket an optional name of up to 18 characters. Use the flag icon in the preview to inspect the markings on the hull. Drag to rotate and pinch or scroll to zoom. **Blueprint** opens an animated exploded view. Select a component for a closer look and use **Assemble** or **Explode** to replay the motion. The internal components are illustrative.

**Equip rocket** saves the active design for future launches in this browser and takes you to the mission list. Back or Escape discards edits. The model, engine visuals and hull markings are cosmetic. All seven rockets use the same controls, fuel, flight physics, landing checks and high scores. The destination landers and crew capsule keep their own designs.

The offline flag atlas uses [flag-icons](https://github.com/lipis/flag-icons) 7.9.0. The [MIT notice](assets/flags.LICENSE.txt) is also included in the standalone game.

## Flight display

The T+ clock counts active play time from launch. It pauses with the flight and resets on restart. Read altitude, vertical speed and lateral drift at lower left. Positive drift is rightward. During transfer the display shows progress and speed, then switches to altitude for landing or range and closing speed for docking. The lower-right fuel gauge shows the landing reserve on an altitude run and the steering target during guided flight.

## Fly the five missions

Choose **Play** and hover over a mission or use the arrow keys to preview Earth, Mars, the ISS above Earth, the Moon or Vesper. Click or press Enter to select. On touchscreens, tap a different card to preview it, then tap again to select. Tap **Select mission** to go straight to the pad.

You can also select a mission with **1** to **5**. All missions are available immediately.

With **Rollout & flight cameras** enabled, a twin-cab transporter carries your equipped rocket up the Pine Ridge ramp. The camera moves in for a look at its name and flag before the tower takes the load. Select **Skip to pad**, or press Space, Enter or Esc to skip. Both paths leave the rocket ready, with full fuel and zero elapsed time. Release the skip key before starting the countdown. Retries, restarts and direct mission links go straight to the pad or checkpoint.

Hold Space or the launch button through the three-second countdown to lift off. Steer with A and D, the arrow keys or the two on-screen arrows. During descent, release between taps. Each tap commands a 0.30 second pulse. The cyan band is a visual starting point. Coast when you are slow enough and watch the speed before the next tap.

1. **Altitude Run** — Use amber fuel to climb. A/D corrects sideways drift without affecting lift or fuel. **Peak if released** includes the distance you'll coast if you release now. **Landing reserve** estimates how much fuel to save for a soft landing. Release at the amber cue. **Landing at risk** means you've dipped below the estimate. Releasing commits you to the coast. Follow the highlighted steering arrows to counter wind. Start tapping near the top of the cyan band. Only a safe landing records the height. The flight log keeps your top five.
2. **Mars delivery** — Fly the ascent and transfer below. Land at Ares Base against a crosswind. Watch the rover deploy on success.
3. **ISS rendezvous** — Fly the crew capsule through two orbital gates. Steer toward the port and use opposite thrust to stop drift. Tap to slow to 0.55 m/s or less. If you stop or back away, a tap pulses forward.
4. **Moon landing** — Fly the lunar transfer. With no drag or wind, use opposite steering input to cancel drift. Brake in short pulses in the lower gravity.
5. **[Event Horizon](RESCUE.md)** — Rescue Mira from Nix and bring her back to Pine Ridge. Land within 35 seconds of arrival and clear 500 m within 20 seconds of boarding. A double-tap during the climb gives an optional boost. In the disc, release thrust, wait for the purple cue and double-tap again to fire emergency Nitro. Steer with A/D to get out faster. Repeat the purple-to-red jump sequence to reach Earth. At 68 m take control, steer onto Pad 01 and brake to 5 m/s or slower.

In Altitude Run the rocket stays intact past 100 km. Flight time speeds up above Pine Ridge and returns to real time for the final 180 m. The T+ clock still shows your play time. For a high flight, watch for **Release now** around T+10 s and leave about 26% fuel for landing. Start tapping the brake when you reach the displayed braking altitude, typically 46 m after a high flight. Short hops need less braking distance.

### From Pine Ridge to space

On payload missions hold thrust and use A and D to keep the tilt needle inside the moving cyan band. Pointing straight up misses orbit. At 100 km the engine cuts off. Let go, then tap Space in the cyan band to separate the payload. Land the booster at Pine Ridge. The reserve gauge now shows the fraction of fuel retained since separation. Choose **Continue** to follow the payload into orbit.

For Mars, the ISS and the Moon, hold thrust to accelerate. You can release and coast without losing speed. Steer through each cyan ring and allow for sideways momentum. The needle predicts where you will settle when you let go of the steering control. After the last gate release thrust, then hold Space again at the **Hold brake** cue. Let go once you reach capture speed. If you stop early, release and press again to move forward. Reach the centre of the final ring at no more than 6 m/s for Mars, 4 m/s for the ISS or 5 m/s for the Moon. Your speed and offset carry into the approach. During the Mars and Moon flyovers, steer with A and D to line up with the pad. Release the direction button as the needle enters the middle of the gauge. The descent stage controls vertical speed until 78 m on Mars or 64 m on the Moon. From there you control the landing. Start tapping at the cyan band, 34 m on Mars or 24 m on the Moon.

The engine diagram above the altitude gauge shows the active vehicle from below. Amber circles show firing engines. Cyan markers show steering and attitude jets. Each rocket has its own launch pattern, and the booster uses a central burn for landing. In space, the two outer engines light up for reverse thrust.

The transfer and landing stages have separate fuel budgets. A failed transfer can be retried after booster recovery. A missed landing can be retried from the destination approach. A landing retry keeps the line you chose during entry. The mission clock includes all attempts and the time spent waiting to retry. R or a fresh mission selection restarts the launch.

| Destination | Target tolerance | Downward or closing speed | Sideways speed |
| --- | ---: | ---: | ---: |
| Pine Ridge | ±9 m | 5 m/s | 4 m/s |
| Mars | ±6 m | 3.6 m/s | 2.7 m/s |
| ISS | ±1.1 m | 0.55 m/s | 0.55 m/s |
| Moon | ±5 m | 2.6 m/s | 1.8 m/s |

## Controls and scenes

- Use **Esc** for the menu, **P** to pause, **M** for audio, **N** for lighting and **R** for a full restart. The camera setting controls the rollout, launch shots and onboard view. The initial camera preference respects reduced motion.
- The title screen uses the live Pine Ridge scene, its animated rail loop, pad, gantry and flight vehicle. The title camera and procedural sky are in `title.js`. The menu and cockpit are in `game.js`, `hud.html` and `style.css`.
- Eight sound suppression jets flood the Pine Ridge pad during countdown. The spray catches the engine light and clears after liftoff. This effect uses no flight fuel.
- With **Rollout & flight cameras** enabled, the countdown takes you from a long shot of Pine Ridge to the nose and the water jets at the base of the rocket. At ignition the camera cuts overhead, under the engines and across the tower before tracking the climb. These views run on the flight clock. Keep holding launch through liftoff.
- On all payload flights, reaching 100 km on course arms the release control. After release the hull camera shows the vents opening, the aft camera looks back from the departing payload, and a wide shot follows both vehicles over Earth. Altitude Run keeps its single rocket.
- On high Earth returns, the chase camera follows the hot hull and the corrective jets through the clouds. A ground camera beside the launch tower picks up the rocket at 640 m and zooms in. At 180 m the onboard view takes over for manual steering, followed by the usual third-person braking view. Short hops skip the high-altitude shots.
- After booster recovery, press **Continue** from any landing angle. The camera pulls back past the launch complex and the coastline, climbs through the clouds and swings behind the payload. This takes 2.8 seconds. The first gate and transfer controls are unchanged. Disabling flight cameras holds the transfer view instead.
- Choose **Explore** from a ready or finished mission to orbit its destination. Drag to orbit, pinch or scroll to zoom, use the arrows or number keys to switch views and **H** to hide the toolbar. The **Play** button returns to the selected mission.
- Use `?mission=1` through `?mission=4` for direct starts or `?explore&site=moon&shot=1` for the lunar lander close-up. Other site keys are `earth`, `mars` and `iss`.

## Simulation and artwork

`physics.js` integrates vertical and horizontal motion at 120 Hz. High-altitude flight uses short simulation substeps during fast forward. Surface gravity decreases with altitude. Air resistance opposes motion and grows with speed squared, with a finite load limit for the deployable drag surfaces. More height supplies more time to gain speed. See [NASA Glenn's falling-object model](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/falling-object-with-air-resistance/).

The altitude forecast integrates a copy of the flight to its apex. The ascent reserve comes from simulated two-taps-per-second landing trials with timing slack. The estimate updates with altitude and is recalculated during braking based on the current speed and active pulse. It does not lock fuel or fire the thrusters.

In Altitude Run, the red **Min at cutoff** mark shows the last fuel level from which a soft landing is possible with perfect timing. Keep at least **5.62%** when you stop climbing. On that path, the very next simulation step leaves **5.51%** and makes a safe landing impossible. The cyan reserve allows timing slack. You can spend the red portion while braking and land with an empty tank. Run `node --test test/cutoff.test.js` to replay the boundary landing and check all later cutoffs.

The prototype uses two flight axes, a tuned crosswind profile, simplified fuel and side jets, compressed scene distances and time, and separate flight conditions for the short and long missions. The 100 km line triggers staging only in missions 2–5. Transfer targeting, atmospheric capture and orbital rendezvous are condensed for play. The ISS view follows a circular path in an accelerated frame with local relative docking controls. This is an arcade flight model. It does not calculate an interplanetary trajectory, heating or full orbital insertion.

## Clear Skies

The original score plays after the first click, tap or keypress. A rising three-note theme follows the rocket from Pine Ridge to touchdown. The launch brass holds a common note as organ and bells take over in space. The descent rhythm enters when the booster crosses 100 km on the way back. It thins to a heartbeat for final approach. Docking has its own orbital cue. A successful recovery or mission brings the theme home in major.

Open **Settings** on the title screen or use the sliders icon at the booth launch pad. **Music** and **Sound effects** have independent levels saved on this device. Set either to 0% for silence on that channel. The effects slider includes engines, guidance tones and applause. Mission Control speech stays on its own channel. The music dips under each spoken line, including the delayed sign-off.

`music.js` synthesizes the instruments and room reflections offline using Web Audio. The audio clock schedules notes independently of the simulation clock. No music samples, streamed tracks or audio from the demo are required.

## Mission Control

Hold launch through the three-second countdown. Releasing before liftoff cancels without using propellant. The T+ clock and the flight simulation begin at ignition. After ignition the original controls and landing limits apply. The countdown also runs with audio off.

**Settings → Mission Control** toggles speech and applause independently of the engine and instrument sounds. **M** mutes the entire mix. Voice and mute preferences are saved locally. Audio needs a browser with Web Audio and MP3 support. All flight instructions remain visible in the HUD.

Flight reports the countdown and vehicle status. Guidance calls out persistent errors, low reserves and the braking window. Their headset audio uses narrow filters, microphone saturation, slight pitch flutter and brief dips in reception. The dips are shallower on urgent instructions. A separate pair of commentators use clear broadcast microphones with short room reflections. Their overlapping reactions at liftoff, separation and landing are original performances created for this game. The [landing broadcast](https://www.youtube.com/watch?v=RYUr-5PYA7s) informed the timing and contrast between the two microphones. All voice audio is synthesized locally.

The commentators react to the visible attitude jets and to actual brake pulses during a controlled Earth descent. A short hop skips the high-altitude commentary. Steering and brake warnings can interrupt a reaction. The room swells on a confirmed landing or docking and the controller signs off as the final wide shot begins. Pause, retry, mute and menu navigation cancel both the current voice and any scheduled sign-off. The audio clock runs independently of the simulation's time compression.

The audience uses [CC0 field recordings](audio/recordings/README.md) by Breviceps, nervousneal and AlaskaRobotics. The game loads the local `assets/applause.mp3` and `assets/applause.json` alongside the voices. To regenerate them, run `python audio/applause.py` with NumPy and FFmpeg available, then `node build.mjs`.

The dialogue uses Kokoro v1.0. Flight and Guidance use `am_michael` and `af_heart` for regular calls. The commentators blend `am_puck` with `am_fenrir` and `af_bella` with `af_heart`. Play works offline without installing any voice software. The regular build embeds `assets/radio.mp3` and the clip timings in `assets/radio.json`.

To revoice the dialogue, edit `audio/lines.json`. Use a plain string for a regular call. For a directed call, each take specifies the speaker, text, speed and an optional pause or overlap in seconds. Each `beats` entry gives the fraction of the take, pitch change in semitones and local duration multiplier. The optional generator uses Python with `kokoro-onnx==0.6.1`, `onnxruntime==1.22.1`, `praat-parselmouth==0.4.7`, NumPy and FFmpeg. Put `kokoro-v1.0.int8.onnx` and `voices-v1.0.bin` from [Kokoro ONNX model files v1.0](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) together in a local folder, run `python audio/generate.py <model-folder>`, then run `node build.mjs`.

### Landing cameras

After a successful Earth return the low camera follows the landing gear and dissipating exhaust, then moves to the player's callsign and flag. Unmarked vehicles get an overhead orbit. A crane view opens onto Pine Ridge at 4.7 seconds and comes to rest at seven seconds. The other missions finish with close-ups of the rover, lunar lander or docked crew. The controls stay available throughout the shots. Disabling cinematic cameras or using the system's reduced-motion preference holds the final view.

## The 3D scenes

- **Pine Ridge.** `scene.js` assembles the spaceport from `ridge.js`, `launch.js`, `range.js`, `station.js`, `airfield.js`, `streets.js`, `civic.js` and `transit.js`. `transporter.js` builds the ramp and truck. `rollout.js` animates the delivery and frames the equipped rocket. The gantry arms, launch deck, service lanes, vehicles and rail line share the same world as the title camera. `foothills.js` builds the mountain skyline.
- **Flight hardware.** `vessels.js` models Pioneer, the crew capsule and the gold-foil lander. `fleet.js` builds the six additional launch vehicles. `airframes.js` supplies the same meshes and curved decals to the hangar and flight scene. `bench.js` handles the interactive preview, component picking and blueprint animation. `hardware.js` animates the landing gear and exhaust. `journey.js` handles the transfer stage, guide rings and payload separation.
- **Earth and space.** `ascent.js` keeps the same rocket and camera through ascent, coast and return in Altitude Run and through separation in missions 2–4. `earthscape.js` extends the launch site to the coast. The terrain, planet and clouds share one coordinate system. `skylight.js` draws the receding horizon, `cumulus.js` traces sunlight through the clouds, and `ascent-fx.js` handles exhaust, condensation and heating. `firmament.js` builds the night sky. `planets.js` generates surface relief, craters and weather.
- **ISS.** `orbital-hardware.js` builds the truss, solar wings, radiators, cupola, arm and docking port. `orbit.js` moves the station, lights and crew capsule together above Earth. In Explore, use keys 1–3 for the station, docking ring and solar wings. N switches the lighting.
- **Mars and the Moon.** `landfall.js` places the landing site on the rotating planet and guides the camera from transfer to touchdown. The altitude curve meets the manual descent at matching velocity. `hinterland.js` and `basin.js` shape the approach terrain and the basin surrounding each base. `outpost.js` builds the surface facilities and rover. Exhaust lifts dust on Mars and sends grains along short arcs on the Moon.
- **Cameras.** `play.js` and `lens.js` maintain framing during changes in scale. After a successful landing or docking, the camera moves closer to the vehicle or pulls back to frame the station. The piloting controls are unchanged.

The supplied images in `assets/` appear on mission cards and flight certificates. The space station, vehicles, launch sites and title environment are 3D geometry. The secondary launch pads are scenery. Heating, exhaust and surface dust are visual effects. See the [asset credits and license notices](../THIRD_PARTY_NOTICES.md).

## Build and verify

- Open this folder in WebStorm to use the shared build, test and preview configurations. See the [development log](docs/jetbrains-workflow.md) for the exact commands and results.
- Run **All game tests** or `node test/all.cjs` for every Node test file. Debug **Inspect landing reserve** to pause at the fuel boundary. Run **Profile flight guidance** to compare the HUD and the complete forecast. Browser checks run separately.
- Run **Stress test booth** or `node test/event-day.cjs` for a simulated eight-hour event. See the [booth trials](docs/booth-trial.md) for browser checks and [performance report](docs/performance.md) for the portable device benchmark.
- Run `node build.mjs` for the standalone file. The build uses Node built-ins. Three.js and Sunstone scene helpers are bundled locally.
- Run `node --test test/build.test.js` to compare offline builds from Windows and LF line endings. The test builds in a temporary directory, leaving your playable file untouched.
- Run `node test/flight-display.cjs` to check the fuel forecast, landing advice, rank changes and idle demonstration in offline Chrome, including keyboard and touch wake-up.
- Run `node test/deluge.cjs` to check spray timing, cancellation and liftoff in a mission and at the booth. Set `CAPTURE=1` for day, night and portrait frames.
- Run `node --test test/race-data.test.js` for per-tick replay and measurement checks. Run `node test/ghost.cjs` for an offline race, pause, retry, spectator display, report and handoff.
- Run `node test/replay.cjs` to check the three replay cameras, slow motion, spectator highlight, score isolation and saved leaders across all five missions.
- Run `node test/operator.cjs` to simulate two visitors, check a failed flight and recovery, switch presets and verify the CSV, phone layout and dashboard persistence.
- Run `node test/booth.cjs` with Playwright Core and Chrome installed for offline booth checks. The test covers rocket selection, full and skipped transport, the original four missions, a failed retry, input during handoff, a touch launch, a page reload and the daily reset. Set `CAPTURE=1` to save screenshots in `test/screenshots/`.
- Run `node --test test/standings.test.js` for daily ranking, tied flights, duplicates, retries, storage fallback and rollover. Run `node test/leaderboard.cjs` for the offline podium, pilot records, all seven rockets, live refresh and phone layouts. Test pilots live only in a temporary browser profile.
- Run `node --test test/event.test.js` for lead messages, ranking gaps and timers. Run `node test/spectator.cjs` to reconnect during a flight and `node test/handoffs.cjs` for 20 offline handoffs, including a simulated date change. Both run in isolated Chrome pages serving the built HTML from disk with external requests blocked.
- Run `node test/record-booth.cjs` with FFmpeg on PATH or set the `FFMPEG` environment variable to its executable. The silent video in `renders/booth-handoff.mp4` uses two automated pilots and accelerated gameplay. The [event test notes](docs/booth-trial.md) separate automated coverage from the human trial.
- Run `node test/booth-markings.cjs` to check camera framing for all seven rockets, live callsign and flag previews, cancellation and the portrait layout.
- Run `node test/certificate.cjs` with Chrome and Playwright Core for the two-window benchmark, downloads, lower-scoring retries, mobile previews and camera cleanup. This test uses a synthetic video stream and a temporary profile. It never opens a physical camera or seeds the live leaderboard.
- Run `node --test test/flight.test.js` for the simulation and `node test/browser.cjs` with Playwright Core and Chrome available for browser tests. The latter controls the animation clock and simulates keyboard and touch input. Set `CAPTURE=1` to save screenshots.
- Run `node test/rollout.cjs` for the transporter, customization, pad handoff and skip checks. Set `VIDEO=1` with FFmpeg available to record the rollout with sound in `renders/rollout.mp4`.
- Run `node test/mission-preview.cjs` to verify the original four 3D mission backgrounds, keyboard and touch navigation, and the return to the launch pad.
- Run `node test/hangar.cjs` for the offline interface, model selection, blueprint controls, small screens and saved settings. Run `node test/hangar-flight.cjs` to fly the same Altitude Run with seven different designs and compare telemetry and high scores. Use `node test/record-hangar.cjs` with FFmpeg for a silent preview in `renders/rocket-hangar.mp4`.
- Run `node test/ascent.cjs` to check the camera cuts, payload and booster framing, cloud alignment and horizon at 30 Hz. Use `MISSION=3` for ISS, `MISSION=4` for the Moon, `MODEL=04` for Ember, `CAPTURE=1` for sample images or `PORTRAIT=1` for the narrow screen check. Use `node test/record-ascent.cjs` with FFmpeg for a silent flight preview. Set `SOLO=1` to use Altitude Run in either script.
- Run `node test/entry.cjs` to check the camera, scene, vehicle identity, terrain clearance and viewport framing during both planetary entries. Set `CAPTURE=1` for sample images. To export a silent preview of both routes, run `node test/record-entry.cjs` with FFmpeg on the path.
- Run `node --test test/radio.test.js test/applause.test.js` for cue timing, failed landings and retries and `node test/record-radio.cjs` for a real Web Audio mix of a lunar mission with deliberate steering errors. Set `VIDEO=1` to export matching gameplay highlights to `renders/control.mp4`.
- Set `LAUNCH=1` and `VIDEO=1` for `node test/record-radio.cjs` to export just the launch and staging sequence with mission audio in `renders/launch-separation.mp4`.
- Run `node test/touchdown.cjs` to inspect all five success sequences in offline Chrome. Set `PORTRAIT=1` for phones or `BLANK=1` to exercise the overhead shot. Set `LANDING=1` and `VIDEO=1` for `node test/record-radio.cjs` to render a short Altitude Run clip with synchronized audio.
- Run `node test/pad-to-orbit.cjs` to check the landing-to-orbit camera path on all three routes. Set `RETURN=1` and `VIDEO=1` for `node test/record-radio.cjs` to record the Moon mission from Earth reentry to the first transfer burn with live audio.
- Run `node test/record-tour.cjs` with Chrome, Playwright Core and FFmpeg available to record a silent 720p montage of the original four missions in `renders/flight-tour.mp4`. It uses the test pilot and the actual game renderer.
- Run `node review.mjs` for the offline camera review. Set the environment variable `SITE` to `mars`, `moon` or `iss` for the other scenes. Omit it for the launch base.
