"""Orchestration: narrate scenes, render frames to ffmpeg, mux audio."""
from __future__ import annotations

import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

from PIL import Image

from . import captions as C
from . import draw as D
from .narration import SceneAudio, Word, _probe_duration, synth_scene
from .scene import THEMES, Layout, Scene, paint_scene

ASPECTS = {"9:16": (1080, 1920), "16:9": (1920, 1080)}


@dataclass
class VideoConfig:
    scenes: list[Scene]
    voice: str = "en-US-AndrewMultilingualNeural"
    aspect: str = "9:16"
    fps: int = 30
    gap: float = 0.28              # silence between scenes (s)
    rate: str = "+6%"
    captions: bool = True
    engine: str = "edge"           # "edge" | "chatterbox"
    ref_voice: str | None = None   # chatterbox voice-clone reference wav
    out: Path = Path("out/video.mp4")


def _ffmpeg() -> str:
    exe = shutil.which("ffmpeg")
    if not exe:
        raise RuntimeError("ffmpeg not found on PATH")
    return exe


def build(cfg: VideoConfig, workdir: Path) -> Path:
    workdir.mkdir(parents=True, exist_ok=True)
    w, h = ASPECTS[cfg.aspect]
    L = Layout(w, h)

    # 1) narrate each scene -------------------------------------------------
    if cfg.engine == "chatterbox":
        audios = _narrate_chatterbox_batch(cfg, workdir)
    else:
        audios = []
        for i, sc in enumerate(cfg.scenes):
            print(f"  narrating scene {i+1}/{len(cfg.scenes)}")
            audios.append(synth_scene(sc.narration, cfg.voice,
                                      workdir / f"s{i}.mp3", rate=cfg.rate,
                                      engine=cfg.engine, ref_voice=cfg.ref_voice))

    # 2) timeline -----------------------------------------------------------
    starts, t = [], 0.0
    for sc, a in zip(cfg.scenes, audios):
        starts.append(t)
        t += a.duration + sc.hold + cfg.gap
    total = t - cfg.gap
    all_words: list[Word] = []
    for st, a in zip(starts, audios):
        all_words += [Word(w.text, w.start + st, w.end + st) for w in a.words]
    cues = C.build_cues(all_words) if cfg.captions else []

    # 3) build audio track (concat with silence padding) --------------------
    audio_path = _build_audio(cfg, audios, workdir)

    # 4) render frames -> ffmpeg -------------------------------------------
    cfg.out.parent.mkdir(parents=True, exist_ok=True)
    n_frames = int(total * cfg.fps)
    cap_y = 0.80 if cfg.aspect == "9:16" else 0.84
    ff = [_ffmpeg(), "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
          "-s", f"{w}x{h}", "-r", str(cfg.fps), "-i", "pipe:0",
          "-i", str(audio_path),
          "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "medium",
          "-crf", "19", "-c:a", "aac", "-b:a", "192k",
          "-shortest", "-movflags", "+faststart", str(cfg.out)]
    proc = subprocess.Popen(ff, stdin=subprocess.PIPE)

    def scene_at(tg):
        idx = 0
        for i, st in enumerate(starts):
            if tg >= st:
                idx = i
        return idx, tg - starts[idx]

    for f in range(n_frames):
        tg = f / cfg.fps
        idx, tl = scene_at(tg)
        sc = cfg.scenes[idx]
        dur = audios[idx].duration
        img = Image.new("RGBA", (w, h))
        paint_scene(img, sc, tl, dur, L)
        if cfg.captions:
            C.paint_captions(img, cues, tg, L, THEMES[sc.theme], cap_y)
        proc.stdin.write(img.convert("RGB").tobytes())
        if f % cfg.fps == 0:
            print(f"  frame {f}/{n_frames}", end="\r")
    proc.stdin.close()
    if proc.wait() != 0:
        raise RuntimeError("ffmpeg failed")
    print(f"\n  wrote {cfg.out}  ({total:.1f}s, {n_frames} frames)")
    return cfg.out


def _narrate_chatterbox_batch(cfg: VideoConfig, workdir: Path) -> list[SceneAudio]:
    """Synth all scenes in ONE model load; caption timing from sentence spans."""
    import json as _json

    tts_py = Path(__file__).resolve().parent.parent / ".venv-tts" / "bin" / "python"
    scripts = Path(__file__).resolve().parent.parent / "scripts"
    jobs = [{"idx": i, "text": sc.narration} for i, sc in enumerate(cfg.scenes)]
    jobs_file = workdir / "jobs.json"
    jobs_file.write_text(_json.dumps(jobs))
    have_all = all((workdir / f"s{i}.wav").exists() and
                   (workdir / f"s{i}.sent.json").exists()
                   for i in range(len(cfg.scenes)))
    if have_all:
        print("  reusing existing scene audio (skip synth)")
    else:
        print(f"  batch-synthesizing {len(jobs)} scenes (one model load)...")
        cmd = [str(tts_py), str(scripts / "synth_all.py"), str(jobs_file),
               str(workdir)]
        if cfg.ref_voice:
            cmd.append(str(cfg.ref_voice))
        subprocess.run(cmd, check=True)

    audios = []
    for i in range(len(cfg.scenes)):
        wav = workdir / f"s{i}.wav"
        meta = _json.loads((workdir / f"s{i}.sent.json").read_text())
        words = _words_from_sentences(meta["sentences"])
        audios.append(SceneAudio(path=wav, duration=_probe_duration(wav),
                                 words=words))
    return audios


def _words_from_sentences(sentences) -> list[Word]:
    """Distribute each sentence's words across its [start,end] span by length."""
    out = []
    for s in sentences:
        toks = s["text"].split()
        if not toks:
            continue
        wts = [len(t) + 1 for t in toks]
        tot = sum(wts) or 1
        span = max(0.0, s["end"] - s["start"])
        t = s["start"]
        for tok, w in zip(toks, wts):
            d = span * w / tot
            out.append(Word(tok, round(t, 3), round(t + d, 3)))
            t += d
    return out


def _build_audio(cfg: VideoConfig, audios, workdir: Path) -> Path:
    ff = _ffmpeg()
    wavs = []
    for i, a in enumerate(audios):
        wav = workdir / f"s{i}_48k.wav"          # distinct from any s{i}.wav source
        subprocess.run([ff, "-y", "-i", str(a.path), "-ar", "48000",
                        "-ac", "2", str(wav)], check=True,
                       capture_output=True)
        wavs.append(wav)
    sil = workdir / "sil.wav"
    subprocess.run([ff, "-y", "-f", "lavfi", "-i",
                    f"anullsrc=r=48000:cl=stereo", "-t", str(cfg.gap),
                    str(sil)], check=True, capture_output=True)
    listing = workdir / "concat.txt"
    with open(listing, "w") as fh:
        for i, wav in enumerate(wavs):
            fh.write(f"file '{wav.resolve()}'\n")
            # hold handled by scene.hold -> pad each scene's tail
            hold = workdir / f"hold{i}.wav"
            subprocess.run([ff, "-y", "-f", "lavfi", "-i",
                            "anullsrc=r=48000:cl=stereo", "-t",
                            str(cfg.scenes[i].hold), str(hold)],
                           check=True, capture_output=True)
            fh.write(f"file '{hold.resolve()}'\n")
            if i < len(wavs) - 1:
                fh.write(f"file '{sil.resolve()}'\n")
    out = workdir / "audio.m4a"
    subprocess.run([ff, "-y", "-f", "concat", "-safe", "0", "-i",
                    str(listing), "-c:a", "aac", "-b:a", "192k", str(out)],
                   check=True, capture_output=True)
    return out
