"""Narration via edge-tts: synth each scene to audio and capture word timings."""
from __future__ import annotations

import asyncio
import json
import subprocess
from dataclasses import dataclass, field
from pathlib import Path

import edge_tts


@dataclass
class Word:
    text: str
    start: float   # seconds, scene-local
    end: float


@dataclass
class SceneAudio:
    path: Path
    duration: float
    words: list[Word] = field(default_factory=list)


async def _synth(text: str, voice: str, rate: str, pitch: str,
                 out: Path) -> list[Word]:
    comm = edge_tts.Communicate(text, voice=voice, rate=rate, pitch=pitch,
                                boundary="WordBoundary")
    words: list[Word] = []
    with open(out, "wb") as fh:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                fh.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start = chunk["offset"] / 1e7          # 100ns -> s
                dur = chunk["duration"] / 1e7
                words.append(Word(chunk["text"], start, start + dur))
    return words


def _probe_duration(path: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "json", str(path)],
        capture_output=True, text=True, check=True).stdout
    return float(json.loads(out)["format"]["duration"])


def synth_scene(text: str, voice: str, out: Path, *, rate="+0%",
                pitch="+0Hz", engine="edge", ref_voice: str | None = None) -> SceneAudio:
    if engine == "chatterbox":
        return _synth_chatterbox(text, out, ref_voice)
    words = asyncio.run(_synth(text, voice, rate, pitch, out))
    dur = _probe_duration(out)
    return SceneAudio(path=out, duration=dur, words=words)


# ---- Chatterbox (offline) via the separate .venv-tts subprocess -----------
_TTS_PY = Path(__file__).resolve().parent.parent / ".venv-tts" / "bin" / "python"
_SCRIPTS = Path(__file__).resolve().parent.parent / "scripts"


def _synth_chatterbox(text: str, out: Path, ref_voice) -> SceneAudio:
    """Synth with Chatterbox (wav) then force-align to recover word timings."""
    wav = out.with_suffix(".wav")
    txt = out.with_suffix(".txt")
    js = out.with_suffix(".words.json")
    txt.write_text(text, encoding="utf-8")
    cmd = [str(_TTS_PY), str(_SCRIPTS / "tts_chatterbox.py"), str(txt), str(wav)]
    if ref_voice:
        cmd.append(str(ref_voice))
    subprocess.run(cmd, check=True)
    dur = _probe_duration(wav)
    try:
        subprocess.run([str(_TTS_PY), str(_SCRIPTS / "align_words.py"),
                        str(wav), str(txt), str(js)], check=True)
        raw = json.loads(js.read_text())
        words = [Word(w["text"], w["start"], w["end"]) for w in raw]
    except Exception as e:                      # aligner model unavailable/offline
        print(f"    [align failed: {e}; using proportional caption timing]")
        words = _proportional_words(text, dur)
    return SceneAudio(path=wav, duration=dur, words=words)


def _proportional_words(text: str, dur: float) -> list[Word]:
    """Fallback word timings: spread words across the clip by length."""
    toks = text.split()
    weights = [len(t) + 1 for t in toks]
    total = sum(weights) or 1
    speech = dur * 0.97
    words, t = [], 0.0
    for tok, w in zip(toks, weights):
        span = speech * w / total
        words.append(Word(tok, round(t, 3), round(t + span, 3)))
        t += span
    return words
