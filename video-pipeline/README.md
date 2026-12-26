# video-pipeline

Code-driven short-video pipeline. Turns a scripted set of scenes into a narrated,
captioned MP4 — no GPU required. Two visual styles:

- **animated** — dark motion-graphics diagrams (rounded nodes, draw-on connectors,
  flow pulses, severity meters, code panels) in the style of system-design channels.
- **whiteboard** — cream board with handwriting (Caveat) that writes itself on.

Narration is Microsoft neural TTS via `edge-tts` (needs internet). Word timings from
TTS drive burned-in **karaoke captions**. Switchable aspect ratio (9:16 / 16:9).

## Setup

```bash
uv sync          # installs edge-tts, pillow, numpy, opencv (headless)
```

Fonts live in `assets/fonts/` (Caveat, JetBrains Mono, Montserrat, Inter — all OFL).

## Render a video

```bash
# vertical short (default)
.venv/bin/python scripts/php_security_short.py --aspect 9:16

# landscape, different voice, no captions
.venv/bin/python scripts/php_security_short.py --aspect 16:9 \
    --voice en-US-EmmaMultilingualNeural --no-captions
```

Output: `out/php_security_short.mp4`. Intermediate audio/frames in `out/work/`.

### Preview the visuals without rendering the whole video

```bash
.venv/bin/python scripts/preview_frames.py 9:16 0.95   # one still per scene -> out/preview/
```

## How a video is defined

A script (see `scripts/php_security_short.py`) is a list of `Scene`s. Each scene has
a `theme`, a `narration` string, and `El` elements positioned in **fractional**
coordinates (0..1 of width/height) so one definition renders at any aspect ratio.
Element kinds: `text`, `node`, `connector`, `badge`, `code`, `meter`, `rule`.
Each element is scheduled with `at` (start, as a fraction of the scene's narration
length) and an `enter` animation (`fade`, `slideup`, `slideleft`, `pop`, `writeon`).

## Pipeline modules

| module | role |
|---|---|
| `pipeline/narration.py` | edge-tts synthesis + word timings |
| `pipeline/draw.py` | fonts, easing, shapes, write-on text |
| `pipeline/scene.py` | scene/element model + compositor |
| `pipeline/captions.py` | karaoke caption cues + rendering |
| `pipeline/build.py` | timeline, frame render → ffmpeg, audio mux |
