"""Chatterbox TTS synth — runs inside the .venv-tts (Python 3.12 + torch) env.

Usage:
    python scripts/tts_chatterbox.py <text_file> <out.wav> [ref_voice.wav]

Reads UTF-8 text from <text_file>, synthesizes to <out.wav> (model sample rate).
If a reference voice wav is given, clones that voice. Long text is split into
sentences and concatenated with short gaps.
"""
import re
import sys

import torch
import torchaudio

from chatterbox.tts import ChatterboxTTS


def split_sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    return [p for p in parts if p.strip()]


def main():
    text_file, out_wav = sys.argv[1], sys.argv[2]
    ref = sys.argv[3] if len(sys.argv) > 3 else None
    text = open(text_file, encoding="utf-8").read().strip()

    torch.set_num_threads(torch.get_num_threads())  # use all CPU cores
    model = ChatterboxTTS.from_pretrained(device="cpu")
    sr = model.sr

    chunks = []
    gap = torch.zeros(1, int(sr * 0.18))
    for sent in split_sentences(text):
        kw = dict(exaggeration=0.45, cfg_weight=0.5, temperature=0.7)
        if ref:
            kw["audio_prompt_path"] = ref
        wav = model.generate(sent, **kw)
        if wav.dim() == 1:
            wav = wav.unsqueeze(0)
        chunks.append(wav.cpu())
        chunks.append(gap)
    audio = torch.cat(chunks, dim=1) if chunks else torch.zeros(1, sr)
    torchaudio.save(out_wav, audio, sr)
    print(f"wrote {out_wav}  ({audio.size(1)/sr:.2f}s @ {sr}Hz)")


if __name__ == "__main__":
    main()
