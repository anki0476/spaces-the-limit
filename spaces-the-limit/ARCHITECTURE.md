# Space’s the Limit · Technical architecture

**One offline file runs all three views.** The pilot’s window simulates the flight and decides the result. The spectator window shows the race and daily standings. The operator dashboard summarizes anonymous booth sessions.

```mermaid
flowchart TD
    Input["Keyboard or touch"] --> Loop["Game loop"]
    Loop -->|"Commands at 120 Hz"| Sim["Flight simulation"]
    Loop -->|"Altitude Run inputs"| Tape["Local replay"]
    Tape -->|"Next pilot"| Ghost["Separate ghost simulation"]
    Ghost --> View["Three.js scene and HUD"]
    Sim -->|"Flight state"| View
    Sim -->|"Sampled poses"| Playback["Flight replay"]
    Playback -->|"Camera and speed"| View
    Playback -->|"Record highlight"| Display
    Loop -->|"Frame intervals"| Quality["Adaptive graphics"]
    Quality -->|"3D buffer and shading"| View
    Sim -->|"Anonymous milestones"| Report["Local session log"]
    Report --> Ops["Operator dashboard and CSV"]
    Sim -->|"Successful mission"| Card["Optional PNG certificate"]
    Sim -->|"Booth telemetry"| Feed["BroadcastChannel"]
    Sim -->|"Successful booth flight"| Board["Daily standings by mission"]
    Board -->|"Local records"| Display["Spectator window"]
    Feed -->|"Live updates"| Display
    classDef flight fill:#133354,color:#fff,stroke:#579dd1
    classDef event fill:#0f4648,color:#fff,stroke:#42bbb7
    class Loop,Sim,Ghost flight
    class Board,Feed,Display,Report,Ops event
```

## What happens when the pilot releases thrust?

1. **Forecast.** During ascent, [the guidance code](physics.js) coasts a copy of the current state to predict the peak. It uses that height to estimate the braking altitude and fuel reserve. The pilot decides when to cut thrust.
2. **Flight.** [The game loop](game.js) accumulates elapsed time and steps the simulation in 1/120-second increments. A brake tap fires for 36 ticks, or 300 ms. [The renderer](play.js) maps altitude to scene scale and selects cameras independently of the scoring rules. All seven rocket designs use the same physics.
3. **Replay.** [The recorder](race.js) saves a command per tick. [The decoder](race-data.js) reruns those commands to validate a complete flight. The next booth pilot can race the previous pilot’s last completed Altitude Run, even a crash. Only the live pilot can score.
4. **Ranking.** [Daily standings](standings.js) store one best result per pilot session and mission. The original altitude key still sorts by safe peak, then pad offset and touchdown speed. Each time trial has its own key and ranks the full ignition-to-finish clock rounded to hundredths, including checkpoint retries. Equal times share a rank. Duplicate flight IDs cannot post twice.

## Drawing and playback

[Graphics quality](graphics.js) adapts the 3D buffer, contact shading and shadow cadence. It never chooses the physics step. [The flight recorder](flight-tape.js) samples the current mission every six ticks and at stage changes. It reduces the sampling rate on unusually long flights. [Replay](replay.js) interpolates these samples without running the live simulation. The booth archives the top flight per mission in IndexedDB and checks the exact flight ID before making it available on the daily board.

## Offline operation and privacy

[The build](build.mjs) embeds Three.js, game modules, interface, artwork, flags and audio in `index.html`. For two screens, run `node serve.mjs` here and open `?booth` and `?spectator` at the [same local address](http://127.0.0.1:8176/) in one browser profile. [The server](serve.mjs) only serves the file. [Live telemetry](broadcast.js) travels between windows through the browser. [The spectator](spectator.js) reads standings and can reconnect mid-flight. There is no cross-device synchronization.

Standings and replays use local browser storage with an in-memory fallback. Session IDs distinguish pilots who reuse a callsign. The booth assumes a trusted operator with access to local records. [Certificates](certificate.js) request camera access only when a player selects **Add selfie**. Closing the card clears the photo from the game. A downloaded PNG remains on the device.

[Booth measurements](operations.js) use separate random session keys. [The dashboard](operator.js) listens for local updates and reads the last seven days of anonymous records. It sends no commands to the game and can run without WebGL. These records omit callsigns, selfies, flags, leaderboard IDs and trajectories.

## Verification

Inspect the tests for [fuel predictions and taps](test/flight.test.js), [tick-by-tick replay](test/race-data.test.js), [offline spectator reconnection](test/spectator.cjs) and [camera denial and cleanup](test/certificate.cjs). [The build check](test/build.test.js) compares fresh builds from Windows and Unix line endings with the shipped file.
