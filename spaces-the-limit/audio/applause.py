"""Edit the CC0 room recordings listed in recordings/README.md. Requires FFmpeg."""
import json
from pathlib import Path
import subprocess
import numpy as np

here = Path(__file__).resolve().parent
out = here.parent / 'assets'
rate = 32000


def recording(name):
    # Keep some stereo room sound around the centered headset voice.
    data = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-i', str(here / 'recordings' / name),
        '-af', 'highpass=f=145,lowpass=f=7600', '-ac', '2',
        '-ar', str(rate), '-f', 'f32le', 'pipe:1'])
    stereo = np.frombuffer(data, dtype='<f4').reshape(-1, 2)
    return .55 * stereo + .45 * stereo.mean(axis=1, keepdims=True)


def excerpt(source, start, duration, attack, release):
    index = round(start * rate)
    sound = source[index:index + round(duration * rate)].copy()
    for end, seconds in [(sound, attack), (sound[::-1], release)]:
        n = round(seconds * rate)
        end[:n] *= np.sin(np.linspace(0, np.pi / 2, n)[:, None]) ** 2
    return sound


near = recording('applause-462362.mp3')
room = recording('audience-500977.mp3')
hall = recording('cheer-221568.mp3')
# Keep the spontaneous first whoop and soften the close whistle.
window = np.hanning(13)
for channel in hall.T:
    channel[:] = np.convolve(channel, window / window.sum(), mode='same')
# Leave space for the tower-clear and handoff instructions after the shorter cues.
reactions = {
    'liftoff': (excerpt(room, 2.11, 1.92, .24, .51)
                + .64 * excerpt(near, 0, 1.92, .13, .54)),
    'sep': excerpt(room, 3.69, 2.54, .29, .56),
    'jets': excerpt(hall, 3.79, 3.92, .39, 1.16),
    'burning': excerpt(hall, 2.05, 3.32, .36, 1.31),
    'recovered': (excerpt(hall, 1.1, 3.45, .1, .97)
                  + .32 * excerpt(room, 1.5, 3.45, .26, .86)),
    'success': (excerpt(hall, 1.02, 7.02, .09, 1.25)
                + .39 * excerpt(room, .52, 7.02, .65, 1.1)),
}

clips = {}
track = bytearray()
for name, take in reactions.items():
    # Match perceived levels without flattening the natural rhythm of the hands.
    mono = take.mean(axis=1)
    gain = .112 / np.std(mono)
    clips[name] = [len(track) / (rate * 8), len(take) / rate]
    track.extend((take * gain).astype('<f4').tobytes())

subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac', '2',
                '-i', 'pipe:0', '-af', 'alimiter=limit=0.8:attack=4:release=70:level=0:latency=1',
                '-c:a', 'libmp3lame', '-b:a', '128k', str(out / 'applause.mp3')],
               input=track, check=True)
(out / 'applause.json').write_text(json.dumps(clips, indent=2) + '\n', encoding='utf8')
