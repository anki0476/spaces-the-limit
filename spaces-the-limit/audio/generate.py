"""Build the offline Mission Control bank. See README for prerequisites."""
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
import onnxruntime as ort
import parselmouth as pm
from kokoro_onnx import Kokoro
from parselmouth.praat import call

here = Path(__file__).resolve().parent
rate = 24000
guidance = set('pitchLeft pitchRight thrust cutSoon cut reserve empty prepare tap held fast left right release brake stopBraking forward docking dockSlow dockBrake'.split())


def synthesizer(folder):
    options = ort.SessionOptions()
    options.intra_op_num_threads = 3
    options.inter_op_num_threads = 1
    session = ort.InferenceSession(str(folder/'kokoro-v1.0.int8.onnx'), sess_options=options,
                                   providers=['CPUExecutionProvider'])
    engine = Kokoro.from_session(session, str(folder/'voices-v1.0.bin'))

    def style(base, accent, tone, delivery):
        # Keep the character's timbre close to the regular flight calls, and
        # give the prosody half of the Kokoro style vector a larger change.
        vector = engine.get_voice_style(base).copy()
        other = engine.get_voice_style(accent)
        vector[..., :128] = (1-tone)*vector[..., :128] + tone*other[..., :128]
        vector[..., 128:] = (1-delivery)*vector[..., 128:] + delivery*other[..., 128:]
        return vector

    voices = {'Flight': style('am_michael', 'am_puck', .27, .72),
              'Guidance': style('af_heart', 'af_bella', .12, .47),
              'Host': style('am_puck', 'am_fenrir', .24, .42),
              'Analyst': style('af_bella', 'af_heart', .36, .35)}

    def speak(text, actor, speed):
        samples, sr = engine.create(text, voice=voices.get(actor, actor), speed=speed, lang='en-us')
        assert sr == rate
        return samples
    return speak


def performance(samples, actor, beats):
    # The pitch tier follows the original glottal pulses, leaving consonants
    # alone. Each beat gives position in the take, semitone lift and stretch.
    sound = pm.Sound(samples, sampling_frequency=rate)
    limits = (71, 330) if actor in ('Flight', 'Host') else (118, 480)
    m = call(sound, 'To Manipulation', .01, *limits)
    pt = call(m, 'Extract pitch tier')
    dur = call(m, 'Extract duration tier')
    points = [(call(pt, 'Get time from index', i), call(pt, 'Get value at index', i))
              for i in range(1, call(pt, 'Get number of points') + 1)]
    call(pt, 'Remove points between', 0, sound.duration)
    fractions, steps, lengths = np.transpose(beats)
    times = fractions * sound.duration
    for t, f0 in points:
        semitones = np.interp(t, times, steps)
        pitch = f0 * 2 ** (semitones / 12)
        # The presenters project over the room. Keep the ends of stressed
        # vowels up instead of letting them fall back into a speaking register.
        if actor in ('Host', 'Analyst'):
            male = actor == 'Host'
            center, lift = (158, 1.32) if male else (234, 1.19)
            pitch = center * lift * (pitch / center) ** .76
            pitch *= 1 + .011 * np.sin(t * 35) + .008 * np.sin(t * 61)
        call(pt, 'Add point', t, pitch)
    for t, length in zip(times, lengths):
        call(dur, 'Add point', t, length)
    call([pt, m], 'Replace pitch tier')
    call([dur, m], 'Replace duration tier')
    return call(m, 'Get resynthesis (overlap-add)').values[0]


def phrase(speak, text, actor, speed, beats=None):
    samples = speak(text, actor, speed)
    voiced = np.flatnonzero(np.abs(samples) > .006)
    # Shorter handles when joining two speakers on a single transmission.
    lead, tail = (400, 640) if beats else (1100, 1750)
    samples = samples[max(0, voiced[0]-lead):voiced[-1]+tail]
    if beats:
        samples = performance(samples, actor, beats)
    if actor in ('Host', 'Analyst'):
        # A projected voice has stronger upper harmonics and more contrast
        # between the onset and release. Follow the words in the score.
        x, accent, _ = np.transpose(beats)
        energy = np.interp(np.linspace(0, 1, len(samples)), x, accent)
        samples = (samples + 1.55 * np.diff(samples, prepend=0)) * (1 + .07 * energy)
        samples = np.tanh(samples * .39 / np.sqrt(np.mean(samples*samples)))
        if actor == 'Host':
            # A slightly deeper, longer exclamation underneath the faster
            # analyst. Do this before the two mics overlap.
            samples = np.interp(np.arange(0, len(samples), .918),
                                np.arange(len(samples)), samples)
    samples = np.tanh(samples * .185 / np.sqrt(np.mean(samples*samples)))
    samples[:192] *= np.linspace(0, 1, 192)
    samples[-300:] *= np.linspace(1, 0, 300)
    return samples


def cue(speak, key, line):
    if isinstance(line, str):
        if key in guidance:
            return phrase(speak, line, 'af_heart', 1.065)
        return phrase(speak, line, 'am_michael', 1.04)
    # One interruptible cue. Never queue the answer behind a new instruction.
    mix = np.zeros(0)
    for take in line:
        part = phrase(speak, take['text'], take['voice'], take['speed'], take['beats'])
        # A second presenter can pick up the last syllable of the first.
        start = len(mix) + round((take.get('pause', 0) - take.get('overlap', 0))*rate)
        assert 0 <= start and start + len(part) >= len(mix)
        mix = np.pad(mix, (0, start + len(part) - len(mix)))
        mix[start:] += part
    return mix


def build(speak, out):
    lines = json.loads((here/'lines.json').read_text(encoding='utf8'))
    bank = bytearray()
    timings = {}
    for key, line in lines.items():
        samples = cue(speak, key, line)
        offset = len(bank)//4
        gap = 2400
        timings[key] = [round(offset/rate, 5), round((len(samples)+gap*2)/rate, 5)]
        bank.extend(np.pad(samples, gap).astype('<f4').tobytes())
        print(key, round(len(samples)/rate, 2), flush=True)

    subprocess.run(['ffmpeg', '-v','error','-y','-f','f32le','-ar',str(rate),'-ac','1','-i','pipe:0',
        # Retain the presenters' breath and bass. Only the flight loop gets a
        # radio filter in the browser.
        '-af','highpass=f=85,lowpass=f=10100,alimiter=limit=0.91:attack=3:release=60:latency=1:level=0',
        '-codec:a','libmp3lame','-b:a','80k',str(out/'radio.mp3')],input=bank,check=True)
    (out/'radio.json').write_text(json.dumps(timings, indent=2)+'\n',encoding='utf8')


if __name__ == '__main__':
    build(synthesizer(Path(sys.argv[1])), here.parent/'assets')
