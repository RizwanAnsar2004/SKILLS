"""Batch Chatterbox synth — loads the model ONCE for all scenes. Runs in .venv-tts.

Usage:
    python scripts/synth_all.py <jobs.json> <out_dir> [ref_voice.wav]

jobs.json: [{"idx": 0, "text": "..."}, ...]
For each job writes:
    <out_dir>/s{idx}.wav            concatenated scene audio
    <out_dir>/s{idx}.sent.json      {"sr":.., "sentences":[{"text","start","end"}]}
Sentence spans give caption timing without any network aligner.
"""
import json
import re
import sys
from pathlib import Path

import torch
import torchaudio

from chatterbox.tts import ChatterboxTTS


def split_sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    return [p for p in parts if p.strip()]


def _chunk(sentences: list[str], max_chars: int) -> list[list[str]]:
    """Group sentences so each generate() call stays under max_chars."""
    groups, cur, n = [], [], 0
    for s in sentences:
        if cur and n + len(s) > max_chars:
            groups.append(cur)
            cur, n = [], 0
        cur.append(s)
        n += len(s) + 1
    if cur:
        groups.append(cur)
    return groups or [[""]]


def main():
    jobs = json.loads(Path(sys.argv[1]).read_text())
    out_dir = Path(sys.argv[2])
    out_dir.mkdir(parents=True, exist_ok=True)
    ref = sys.argv[3] if len(sys.argv) > 3 else None

    torch.set_num_threads(max(1, torch.get_num_threads()))
    print("loading Chatterbox model (once)...", flush=True)
    model = ChatterboxTTS.from_pretrained(device="cpu")
    sr = model.sr
    gap_s = 0.18
    gap = torch.zeros(1, int(sr * gap_s))

    for job in jobs:
        idx, text = job["idx"], job["text"]
        wav_path = out_dir / f"s{idx}.wav"
        meta_path = out_dir / f"s{idx}.sent.json"
        if wav_path.exists() and meta_path.exists():
            print(f"scene {idx}: reuse (exists)", flush=True)
            continue
        # Chatterbox handles a whole short scene per call -> continuous,
        # natural prosody (no per-sentence seams). Chunk only if very long.
        groups = _chunk(split_sentences(text), max_chars=240)
        chunks, sentences, t = [], [], 0.0
        for grp in groups:
            gtext = " ".join(grp)
            kw = dict(exaggeration=0.5, cfg_weight=0.5, temperature=0.75)
            if ref:
                kw["audio_prompt_path"] = ref
            wav = model.generate(gtext, **kw)
            if wav.dim() == 1:
                wav = wav.unsqueeze(0)
            wav = wav.cpu()
            dur = wav.size(1) / sr
            sentences.append({"text": gtext, "start": round(t, 3),
                              "end": round(t + dur, 3)})
            chunks.append(wav)
            chunks.append(gap)
            t += dur + gap_s
        audio = torch.cat(chunks, dim=1) if chunks else torch.zeros(1, sr)
        torchaudio.save(str(out_dir / f"s{idx}.wav"), audio, sr)
        (out_dir / f"s{idx}.sent.json").write_text(
            json.dumps({"sr": sr, "sentences": sentences}))
        print(f"scene {idx}: {audio.size(1)/sr:.2f}s, "
              f"{len(groups)} chunk(s)", flush=True)
    print("### SYNTH_ALL DONE", flush=True)


if __name__ == "__main__":
    main()
