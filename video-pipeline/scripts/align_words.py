"""Forced alignment — runs inside .venv-tts. Produces word timings for captions.

Usage:
    python scripts/align_words.py <audio.wav> <text_file> <out.json>

Uses torchaudio's MMS_FA char-based aligner to map the known transcript onto the
audio, emitting [{"text","start","end"}] (seconds). Display tokens keep their
original spelling; alignment uses a letters-only normalization of each token.
"""
import json
import re
import sys

import torch
import torchaudio
from torchaudio.pipelines import MMS_FA as BUNDLE

SR = BUNDLE.sample_rate  # 16000


def tokens(text: str):
    """Return (display_words, norm_words) dropping tokens with no letters."""
    disp, norm = [], []
    for w in text.split():
        n = re.sub(r"[^a-z']", "", w.lower())
        if n:
            disp.append(w)
            norm.append(n)
    return disp, norm


def main():
    audio_file, text_file, out_json = sys.argv[1], sys.argv[2], sys.argv[3]
    text = open(text_file, encoding="utf-8").read()
    disp, norm = tokens(text)

    wav, sr = torchaudio.load(audio_file)
    if wav.size(0) > 1:
        wav = wav.mean(0, keepdim=True)
    if sr != SR:
        wav = torchaudio.functional.resample(wav, sr, SR)

    model = BUNDLE.get_model()
    tokenizer = BUNDLE.get_tokenizer()
    aligner = BUNDLE.get_aligner()
    with torch.inference_mode():
        emission, _ = model(wav)
        spans = aligner(emission[0], tokenizer(norm))

    ratio = wav.size(1) / emission.size(1)
    words = []
    for word, span in zip(disp, spans):
        start = ratio * span[0].start / SR
        end = ratio * span[-1].end / SR
        words.append({"text": word, "start": round(start, 3),
                      "end": round(end, 3)})
    json.dump(words, open(out_json, "w"))
    print(f"aligned {len(words)} words -> {out_json}")


if __name__ == "__main__":
    main()
