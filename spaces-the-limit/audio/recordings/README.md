# Mission Control room recordings

These field recordings were released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The local MP3s are the Freesound high-quality versions used to build the game's offline audio.

- [Small applause](https://freesound.org/people/Breviceps/sounds/462362/) by Breviceps. [Source audio](https://cdn.freesound.org/previews/462/462362_9159316-hq.mp3) is stored as `applause-462362.mp3`.
- [Applause, small audience](https://freesound.org/people/nervousneal/sounds/500977/) by nervousneal. [Source audio](https://cdn.freesound.org/previews/500/500977_6110723-hq.mp3) is stored as `audience-500977.mp3`.
- [Cheering and clapping crowd 1](https://freesound.org/people/AlaskaRobotics/sounds/221568/) by AlaskaRobotics. [Source audio](https://cdn.freesound.org/previews/221/221568_1282865-hq.mp3) is stored as `cheer-221568.mp3`.

`audio/applause.py` trims and fades the recordings, filters the room sound, narrows the stereo field and levels the peaks. A quiet section of the third recording accompanies braking. The full cheer starts on confirmed recovery or mission success. Only the edited clips are embedded in the game.
