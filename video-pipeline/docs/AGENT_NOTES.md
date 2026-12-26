# Agent Notes — instructions for future me

Hard-won context for the `video-pipeline` project. Read this before touching TTS or
re-rendering. Pairs with `docs/GUIDE.md` (the general how-to). This file is the
"don't repeat my mistakes" layer.

---

## The working setup (as of 2026-10-24)

- **Two Python envs:**
  - `.venv` (Python 3.14) — the pipeline itself (Pillow/numpy/ffmpeg/edge-tts).
  - `.venv-tts` (Python 3.12) — Chatterbox + torch. **Torch has no 3.14 wheels**, so
    TTS MUST live in the 3.12 env. The pipeline shells out to it.
- **ffmpeg** is system `/usr/bin/ffmpeg` (NOT in either venv — don't call `.venv/bin/ffmpeg`).
- **No GPU.** torch is `2.6.0+cpu`. Never let it pull CUDA (see pitfalls).

### The command that works (current default: gen-z script, native Chatterbox voice)
```bash
cd <path-to>/video-pipeline
PYTHONUNBUFFERED=1 .venv/bin/python scripts/php_security_short.py \
    --aspect 9:16 --engine chatterbox --out out/php_security_short_cb.mp4
```
- Runs in the background; ~8 min cold (model load + 9-scene synth + frames).
- **Resumable:** it reuses `out/work/s{i}.wav` + `s{i}.sent.json` if present. To
  re-synth ONE scene, delete just that scene's `s{i}.wav` + `s{i}.sent.json` and re-run —
  the other 8 are reused, frames always re-render.
- Edge-tts path (instant, online, completes sentences): drop `--engine chatterbox`.

---

## TTS decision tree

1. **edge-tts** — default, online, fast, completes sentences. User's verdict: "feels AI."
2. **Chatterbox** (offline, chosen) — most natural offline, BUT:
   - Loads a ~3 GB model. **Batch all scenes in ONE process** (`scripts/synth_all.py`) —
     never one-process-per-scene (that reloads 3 GB × 9 = ~15 min wasted). This is wired.
   - **Synthesize each scene as one chunk**, not sentence-by-sentence. Per-sentence synth
     caused seams + the "sentences not completed to voice" complaint. `synth_all.py`
     groups sentences up to ~240 chars per `generate()` call.
   - **Native voice ("the first one") was preferred** over cloning an edge-tts Ava
     reference (`--ref-voice`). Cloning a synthetic clip degraded it. Default = no ref.
   - CPU synth ≈ 3.4 words/s; a scene ≈ 1 chunk ≈ 10s audio.
3. **ElevenLabs / OpenAI** — most human, but need an API key. User **declined keys**
   ("don't wanna deal with a key"). Don't push these again unless they ask.

---

## Pitfalls hit this session (and the fix)

| Symptom | Cause | Fix |
|---|---|---|
| Install pulls ~5 GB, crawls | `pip install torch` grabs `nvidia-cuda-*` wheels | install torch from `--index-url https://download.pytorch.org/whl/cpu` |
| `No module named pip` in `.venv-tts` | uv venvs have no pip | use `uv pip install --python .venv-tts/bin/python ...` |
| Downloads time out / DNS `Name or service not known` | flaky network | retry loop; uv resumes from cache each lap; `UV_HTTP_TIMEOUT=600` |
| Aligner (`align_words.py`) hangs forever | torch-hub model download stalls, no timeout | DON'T depend on it. Captions fall back to sentence-span proportional timing. The MMS_FA aligner is optional. |
| `font size must be greater than 0` crash mid-render | "pop" anim scale → 0 on a frame → `int(size*0)=0` | guarded: `draw.font()` does `max(1,size)`; pop scale floored at 0.02 |
| ffmpeg input==output collision | `.wav` source resampled to same `s{i}.wav` name | resample target is `s{i}_48k.wav` |
| `_probe_duration not defined` in build | it lives in `narration.py` | imported into `build.py` |
| edge-tts gives 0 words | needs `boundary="WordBoundary"` | already set |

---

## Script / tone

- The **shipped video** (`out/php_security_short_cb.mp4`) and the current `scripts/
  php_security_short.py` narration are **full Gen-Z** — the user said to leave that one
  as-is.
- **For FUTURE videos: use Gen-Z LITE**, not full (user: "genz but not much", 2026-10-24),
  via the `gen-z-claude-bro` skill (github.com/kidskoding/gen-z-claude-bro). Light sprinkle
  only: a couple "ngl"s, "ok real quick", "here's the catch". **Avoid heavy slang**
  ("big yikes", "periodt", "cooked", "it's giving X", "no cap", "bro"). **NO emoji** (spoken).
- Spell numbers for TTS: versions as "eight point five point twelve" (the user explicitly
  wanted the "point"s), NOT "8.5.12" and NOT "eight five twelve".
- **Do NOT voice the CVE IDs** — user asked to just say "two bugs". On-screen cards still
  show `CVE-2026-109618/109619`.
- Keep sentences flowing (contractions, connectors); avoid clipped bullet-list cadence.

## Content/safety

- Security topic stays **defensive/educational**: what the flaw is, impact, affected
  versions, how to patch/mitigate. **No exploit steps, payloads, or attack chains** — a
  safety filter blocked earlier drafts that drifted that way. The real-world subject is
  the Oct 2026 PHP release (CVE-2026-109618/109619, "PHP2Shell").
