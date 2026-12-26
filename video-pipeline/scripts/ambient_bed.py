"""Original, quiet ambient music bed (slow warm chords, soft bells, reverb) to sit under narration.

Usage: .venv-tts/bin/python scripts/ambient_bed.py OUT.wav SECONDS
"""
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import fftconvolve, lfilter

SR = 48000
CHORD_SECONDS = 8.0
FADE_SECONDS = 2.5
CHORDS = [
    [146.83, 220.00, 277.18, 329.63, 369.99],
    [123.47, 185.00, 246.94, 293.66, 369.99],
    [98.00, 196.00, 246.94, 293.66, 369.99],
    [110.00, 164.81, 220.00, 277.18, 329.63],
]
BELL_GAIN = 0.05
PAD_GAIN = 0.11


def pad_note(freq: float, n: int, rng: np.random.Generator) -> np.ndarray:
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for ch, detune in enumerate((-0.18, 0.18)):
        f = freq + detune
        phase = rng.uniform(0, 2 * np.pi)
        wave = np.sin(2 * np.pi * f * t + phase) + 0.25 * np.sin(4 * np.pi * f * t + phase) + 0.08 * np.sin(6 * np.pi * f * t)
        out[:, ch] = wave
    return out


def bell(freq: float, rng: np.random.Generator) -> np.ndarray:
    n = int(SR * 3.0)
    t = np.arange(n) / SR
    env = np.exp(-t * 2.2) * np.minimum(1.0, t / 0.01)
    tone = (np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(2 * np.pi * freq * 2.01 * t)) * env
    pan = rng.uniform(0.3, 0.7)
    return np.stack([tone * (1 - pan), tone * pan], axis=1)


def main() -> None:
    out_path, seconds = sys.argv[1], float(sys.argv[2])
    rng = np.random.default_rng(7)
    total = int(SR * (seconds + 4))
    mix = np.zeros((total, 2))
    seg = int(SR * CHORD_SECONDS)
    fade = int(SR * FADE_SECONDS)
    k = 0
    for start in range(0, total, seg):
        chord = CHORDS[k % len(CHORDS)]
        n = min(seg + fade, total - start)
        env = np.ones(n)
        env[:fade] = np.linspace(0, 1, fade)[: n] if n >= fade else np.linspace(0, 1, n)
        if n > fade:
            env[-fade:] = np.linspace(1, 0, fade)
        block = sum(pad_note(f, n, rng) for f in chord) / len(chord)
        mix[start:start + n] += block * env[:, None] * PAD_GAIN
        for beat in range(4):
            if rng.random() < 0.55:
                b = bell(chord[rng.integers(2, len(chord))] * 2, rng)
                at = start + int(SR * (beat * 2.0 + rng.uniform(0, 0.4)))
                if at >= total:
                    continue
                end = min(at + len(b), total)
                mix[at:end] += b[: end - at] * BELL_GAIN
        k += 1
    t = np.arange(total) / SR
    mix *= (0.85 + 0.15 * np.sin(2 * np.pi * 0.05 * t))[:, None]
    ir_n = int(SR * 2.2)
    ir_t = np.arange(ir_n) / SR
    ir = rng.standard_normal((ir_n, 2)) * np.exp(-ir_t * 3.0)[:, None]
    ir /= np.abs(ir).sum(axis=0) / 6
    wet = np.stack([fftconvolve(mix[:, c], ir[:, c])[:total] for c in range(2)], axis=1)
    out = 0.65 * mix + 0.35 * wet
    alpha = np.exp(-2 * np.pi * 3500 / SR)
    out = lfilter([1 - alpha], [1, -alpha], out, axis=0)
    out = out[: int(SR * seconds)]
    out /= np.abs(out).max() / 0.7
    wavfile.write(out_path, SR, (out * 32767).astype(np.int16))
    print(f"wrote {out_path} ({seconds:.0f}s)")


if __name__ == "__main__":
    main()
