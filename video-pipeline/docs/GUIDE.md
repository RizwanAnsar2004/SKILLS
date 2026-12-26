# Video Pipeline — Reuse Guide

How to make a narrated, captioned short/long video from a script, on this machine
(CPU only, no GPU). Keep this file; it's the playbook for future videos.

---

## 0. TL;DR

```bash
# one-time
uv sync

# make a video (edge-tts voice, vertical, burned-in captions)
.venv/bin/python scripts/php_security_short.py --aspect 9:16

# preview just the visuals (fast, no TTS)
.venv/bin/python scripts/preview_frames.py 9:16 0.95
# -> stills in out/preview/
```

Output lands in `out/<name>.mp4`. Intermediates in `out/work/`.

---

## 1. What this project is

A **code-driven** video generator. You describe a video as a list of `Scene`s in a
Python script; the pipeline:

1. narrates each scene with TTS and captures **word timings**,
2. renders animated frames (Pillow) timed to each scene's narration,
3. burns in **karaoke captions** synced to the words,
4. muxes audio + video into an MP4 with ffmpeg.

No GPU needed. A ~60–100s short renders in a few minutes.

### Two visual styles
- **animated** — dark motion-graphics diagrams (rounded nodes, draw-on arrows/
  connectors, flow pulses, severity meters, code panels). System-design-channel look.
- **whiteboard** — cream board, handwriting (Caveat) that writes itself on.

---

## 2. Project layout

```
pipeline/
  narration.py   # TTS synthesis + word timings (engine-agnostic)
  draw.py        # fonts, easing, shapes, write-on text reveal
  scene.py       # Scene/El model + compositor + THEMES
  captions.py    # karaoke caption cues + rendering
  build.py       # timeline, frame render -> ffmpeg, audio mux
scripts/
  <video>.py     # ONE file per video = the content (scenes + narration)
  preview_frames.py  # render one still per scene, no TTS
assets/fonts/    # Caveat, JetBrains Mono, Montserrat, Inter (all OFL)
out/             # rendered videos + work/ intermediates + preview/ stills
docs/GUIDE.md    # this file
```

---

## 3. Authoring a new video

Copy an existing `scripts/<video>.py` and edit the `scenes()` list. A scene:

```python
Scene(theme="animated", hold=0.3, narration="Spoken line here.", elements=[
    El("text", at=0.02, enter=0.5, anim="slideup",
       p={"text": "Big title", "x": 0.5, "y": 0.3, "font": "display",
          "weight": 800, "size": 0.06, "color": "ink"}),
])
```

- **Positions are fractional** (`x`,`y` in 0..1 of width/height) and **sizes are a
  fraction of height** (`size: 0.06` = 6% of frame height). So one scene renders at
  any aspect ratio. Text is centered on its `y`.
- `at` = when the element starts, as a **fraction of that scene's narration length**.
- `enter` = enter-animation length in seconds.
- `anim` = `fade | slideup | slideleft | pop | writeon | none`.
  (`writeon` = handwriting reveal, best with `font:"caveat"` on the whiteboard theme.)

### Element kinds (`El(kind, ...)`, params in `p={}`)
| kind | key params |
|---|---|
| `text` | text, x, y, size, font(`sans|display|mono|caveat`), weight, color, wrap, anchor(`ma|la|ra`) |
| `node` | label, x, y, w, h, fill, edge, fg, size, radius |
| `connector` | x0,y0,x1,y1, color, w, head, pulse(bool), pulse_speed |
| `badge` | text, x, y, color, fg, size, solid(bool) |
| `code` | x, y, w, size, lines=[(text,color),…]  (reveals line by line) |
| `meter` | x, y, r, value(0–10), label, color  (CVSS-style gauge) |
| `rule` | y, x1, x2, color, w  (animated divider line) |

### Colors / theming
Color values are **theme token names** or raw `#hex`. Tokens live in
`pipeline/scene.py` → `THEMES`:
`ink, accent, accent2, muted, panel, panel_fg, node, node_edge, good, danger, grid`.
Edit `THEMES` to re-skin everything at once.

### Writing good narration (matters more than the voice)
- Short sentences. One idea per line. Lead with the stakes (hook in first 2s).
- Spell tricky tokens phonetically for TTS: `"CVE twenty twenty-six, one-oh-nine-
  six-one-eight"`, `"eight-five-twelve"` (not "8.5.12").
- Keep a short to ~60s: roughly 150–170 spoken words.

---

## 4. Voice / TTS engines

Set the voice per render. The pipeline is engine-agnostic (`pipeline/narration.py`).

### edge-tts (default, online, free, no key)
Fast, many languages (incl. Urdu `ur-PK-AsadNeural`). Faint "AI" tone.
```bash
.venv/bin/python scripts/<video>.py --voice en-US-ChristopherNeural
edge-tts --list-voices        # browse voices
```
Natural-leaning English voices: `en-US-AvaMultilingualNeural`,
`en-US-ChristopherNeural`, `en-US-BrianMultilingualNeural`.

Quick A/B of voices on one line:
```bash
.venv/bin/python - <<'PY'
import asyncio, edge_tts
async def go(name,voice):
    c=edge_tts.Communicate("Your hook line.", voice=voice)
    with open(f"out/voicetest/{name}.mp3","wb") as f:
        async for ch in c.stream():
            if ch["type"]=="audio": f.write(ch["data"])
asyncio.run(go("test","en-US-AvaMultilingualNeural"))
PY
```

### Chatterbox (offline, free, most natural/expressive) — separate env
PyTorch has no wheels for this box's Python 3.14, so Chatterbox lives in its **own
3.12 venv** (`.venv-tts`). Audio-only (no word timings) → captions use a forced
aligner (torchaudio MMS_FA).

```bash
# one-time setup
uv venv --python 3.12 .venv-tts
.venv-tts/bin/python -m pip install chatterbox-tts torchaudio
# first run downloads model weights (~a few GB) from HuggingFace

# synth a line
.venv-tts/bin/python scripts/tts_chatterbox.py "Your text" out/line.wav
```

- CPU synth is slow-ish (measure per scene; a short can take several minutes).
- Voice cloning: pass a ~5–10s clean reference wav as the audio prompt to match a
  specific voice (see `scripts/tts_chatterbox.py`).
- Render a video with it: `--engine chatterbox` (see the video script's flags).

### Other options (not installed)
- **ElevenLabs** — most human by far; needs a free API key, text leaves the machine.
- **OpenAI TTS** — very natural; needs a paid API key.
- **Kokoro** — offline, lighter than Chatterbox, decent; needs PyTorch too.

---

## 5. Output format

- `--aspect 9:16` → 1080×1920 (Shorts/Reels/TikTok). `--aspect 16:9` → 1920×1080.
- H.264 (`crf 19`) + AAC 192k, `+faststart`. ~5 MB per minute.
- Captions are burned in. To ship a separate `.srt` instead, build cues from the
  same word list (see `pipeline/captions.py`) — not wired by default.

---

## 6. Render speed & tips

- Preview visuals with `preview_frames.py` before a full render — no TTS, instant.
- `build.py` renders frames single-process and pipes raw RGB to ffmpeg. For long
  videos, lower fps (e.g. 24) or raise `-preset` speed in `build.py`.
- Fonts are variable; weights are set per call. Add fonts to `assets/fonts/` and
  register them in `pipeline/draw.py` → `_FONT_FILES`.

---

## 7. Troubleshooting

| symptom | fix |
|---|---|
| `No module named 'pipeline'` | run from repo root, or the script adds root to `sys.path` |
| edge-tts "No audio received" | bad voice name, or transient; retry / change voice |
| no word timings / captions blank | edge-tts needs `boundary="WordBoundary"` (already set) |
| torch won't install | use the `.venv-tts` 3.12 env, not the main 3.14 venv |
| title overlaps other text | text is centered on `y`; space `y` values ≥ block height |
| colors look wrong | value must be a THEME token or `#hex` |

---

## 8. Content/safety note

Security-topic videos are kept **defensive/educational** — what the flaw is, impact,
affected versions, how to patch/mitigate. No exploit steps, payloads, or attack
chains. (A safety filter blocks exploitation-level content.)
