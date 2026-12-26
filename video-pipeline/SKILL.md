---
name: video-pipeline
description: Make narrated, captioned short videos from code, with no GPU and no video editor. Use when the user wants to script a video as Python scenes and render an MP4 with Microsoft neural TTS (edge-tts), word-synced karaoke captions burned in, and either an animated dark motion-graphics style (nodes, connectors, code panels, meters) or a whiteboard handwriting style, in 9:16 (Shorts/Reels/TikTok) or 16:9. Also use to set the pipeline up for the first time, add a new video script, change voices, aspect ratio or theme, or debug a render.
---

# video-pipeline

A code-driven video generator. A video is a Python file holding a list of `Scene`s (narration text plus positioned elements). The pipeline narrates each scene with edge-tts (capturing word timings), paints frames with Pillow, burns in karaoke captions, and muxes everything into an MP4 with ffmpeg. CPU only; a 60-100 s short renders in a few minutes. Narration with edge-tts needs internet.

The project source sits next to this file: `pipeline/`, `scripts/`, `docs/`, `assets/fonts/`, `pyproject.toml`, `uv.lock`. Copy this whole folder somewhere writable (it is the project root), then work from there. Do not render inside the skills directory.

## What must be set up locally (checklist)

Install and verify these on the machine that renders. Nothing else is needed.

| Need | Why | Verify |
|---|---|---|
| Python 3.11 or newer | the pipeline and scripts | `python3 --version` |
| `uv` | creates the `.venv` and installs the Python packages | `uv --version` |
| `ffmpeg` and `ffprobe` on PATH | audio probing and the final MP4 mux; system packages, not Python deps | `ffmpeg -version && ffprobe -version` |
| Internet access while rendering | `edge-tts` fetches Microsoft neural voices online | `curl -sI https://speech.platform.bing.com` |
| Writable project folder with a few GB free | renders and frames go to `out/` and `out/work/` | `df -h .` |
| The bundled fonts in `assets/fonts/` | text and captions (already included) | `ls assets/fonts` |

No GPU, no API key, no account and no model download are required. Rendering is CPU only. Keep the project outside the skills directory.

## First-time setup

1. Prerequisites: Python 3.11+, [uv](https://docs.astral.sh/uv/), and `ffmpeg` + `ffprobe` on PATH (the code calls `shutil.which("ffmpeg")` and `ffprobe`; install via your package manager, they are not Python deps).
2. From the project root: `uv sync`. This creates `.venv` with edge-tts, pillow, numpy, opencv-python-headless.
3. Fonts are already in `assets/fonts/` (Caveat, JetBrains Mono, Montserrat, Inter; all OFL). No other assets are needed.
4. Smoke test (fast, offline, no TTS): `.venv/bin/python scripts/preview_frames.py 9:16 0.95` writes one PNG per scene to `out/preview/`. Look at one.
5. First real render: `.venv/bin/python scripts/php_security_short.py --aspect 9:16` writes `out/php_security_short.mp4` (intermediates in `out/work/`).

Always run scripts from the project root with `.venv/bin/python` (scripts add the root to `sys.path`; `scripts.php_security_short` is imported by `preview_frames.py`).

## Defining a video

Copy `scripts/php_security_short.py` to `scripts/<name>.py`. It has a `scenes()` function returning `list[Scene]` and a `main()` that parses flags and calls `build(VideoConfig(...), workdir)`. Only `scenes()` and the output name normally change.

```python
from pipeline.build import VideoConfig, build
from pipeline.scene import El, Scene

Scene(theme="animated", hold=0.3, narration="Spoken line here.", elements=[
    El("text", at=0.02, enter=0.5, anim="slideup",
       p={"text": "Big title", "x": 0.5, "y": 0.3, "font": "display",
          "weight": 800, "size": 0.06, "color": "ink"}),
])
```

### Scene fields
- `narration`: text spoken for this scene. Scene length = audio length + `hold` (extra seconds at the end, default 0.4); `VideoConfig.gap` (0.28 s) of silence goes between scenes.
- `theme`: `"animated"` (dark, dotted grid) or `"whiteboard"` (cream, handwriting). Defined in `THEMES` in `pipeline/scene.py`; edit there to re-skin.
- `elements`: list of `El`.

### Elements: `El(kind, at, enter, anim, p={...})`
- Coordinates `x`,`y`,`w`,`h` are fractions (0..1) of width/height; sizes (`size`, `r`, line `w`) are fractions of frame height. One scene therefore renders at any aspect ratio. Text is centred on its `y` by default.
- `at`: start time as a fraction of the scene's narration length (0.5 = halfway through the speech).
- `enter`: entrance animation length in seconds.
- `anim`: `fade` (default), `slideup`, `slideleft`, `pop`, `writeon` (handwriting reveal; text elements only, best with `font:"caveat"` on whiteboard), `none`.
- Colors: a theme token (`ink, accent, accent2, muted, panel, panel_fg, node, node_edge, good, danger, grid`) or a raw `#hex`. Note `whiteboard` lacks `node`/`danger`/`node_edge`, so use `#hex` or other tokens there.

| kind | params (p) |
|---|---|
| `text` | `text` (or `lines`), x, y, size, font (`sans`/`display`/`mono`/`caveat`), weight, color, wrap (fraction of width, default 0.84), anchor (`ma` centre, `la`, `ra`), lh, pen (writeon pen color) |
| `node` | label (`\n` ok), x, y, w, h, fill, edge, fg, size, radius |
| `connector` | x0, y0, x1, y1, color, w, head, pulse (bool moving dot), pulse_speed, pulse_color |
| `badge` | text, x, y, color, fg, size, solid (bool) |
| `code` | x, y (top edge), w, size, `lines=[(text, color), ...]`, revealed line by line |
| `meter` | x, y, r, value (0-10), label (CVSS-style gauge) |
| `rule` | y, x1, x2, color, w (animated divider) |

## Rendering and options

Scripts built on the template accept:
`--aspect 9:16|16:9` (1080x1920 or 1920x1080), `--voice <edge voice>` (default `en-US-AndrewMultilingualNeural`), `--engine edge|chatterbox`, `--ref-voice <wav>` (chatterbox cloning), `--no-captions`, `--out <path>`.

`VideoConfig` also has `fps` (30), `rate` (edge speech rate, `+6%`), `gap`. Output is H.264 crf 19 + AAC 192k, about 5 MB per minute. List voices with `.venv/bin/edge-tts --list-voices`; Urdu, Arabic and many others exist.

Workflow that saves time: write scenes, run `preview_frames.py` (edit the import there to point at your script), fix layout, then do the full render.

## Writing narration that works
- Short sentences, one idea per line, hook in the first two seconds, about 150-170 spoken words for a 60 s short.
- Spell awkward tokens phonetically for TTS (versions as "eight point five point twelve"; put exact IDs on screen, not in speech).
- Keep factual or security topics defensive and educational. The bundled examples (`scripts/*_short.py`, with research notes in `docs/video-scripts/`) show the style.

## Pitfalls
- ffmpeg/ffprobe missing: "ffmpeg not found on PATH" or ffprobe error. Install system ffmpeg.
- edge-tts needs internet; "No audio received" means a bad voice name or a transient failure, retry. Word timings require `boundary="WordBoundary"` (already set); 0 words means captions go blank.
- Overlapping text: text is centred on `y`, so leave vertical room for wrapped blocks. Captions sit at y=0.80 (9:16) or 0.84 (16:9); keep key content above them.
- Colors must be a theme token or `#hex`; an unknown token fails.
- Fonts are variable files; weight is set per call. To add a font, drop it in `assets/fonts/` and register it in `_FONT_FILES` in `pipeline/draw.py`.
- Intermediates in `out/work/` are named `s{i}.*`; use a separate workdir/`--out` per video or stale files confuse you. Delete `out/` freely; it is all regenerable. Frames render single-process, so lower `fps` for long videos.
- Chatterbox (optional offline voice) is a heavy extra: it needs its own Python 3.12 venv at `.venv-tts` (torch has no wheels for newest Pythons; install the CPU build of torch to avoid ~5 GB of CUDA wheels), a multi-GB model download, and slow CPU synthesis. Captions then use proportional sentence timing. Read `docs/GUIDE.md` section 4 and `docs/AGENT_NOTES.md` before using it. Stick to edge-tts unless the user asks.
- `scripts/align_words.py`, `synth_all.py`, `tts_chatterbox.py` and `ambient_bed.py` are optional helpers for the chatterbox path / audio bed; they are not needed for edge-tts renders.

More detail: `docs/GUIDE.md` (full playbook), `docs/AGENT_NOTES.md` (lessons learned), `README.md`.
