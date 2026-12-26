"""Burned-in karaoke captions built from word timings."""
from __future__ import annotations

from dataclasses import dataclass

from PIL import Image, ImageDraw

from . import draw as D
from .narration import Word


@dataclass
class Cue:
    words: list[Word]
    start: float
    end: float


def build_cues(words: list[Word], max_chars=22, max_words=4) -> list[Cue]:
    cues, cur = [], []
    for w in words:
        trial = cur + [w]
        chars = sum(len(x.text) + 1 for x in trial)
        if cur and (chars > max_chars or len(trial) > max_words):
            cues.append(Cue(cur, cur[0].start, cur[-1].end))
            cur = [w]
        else:
            cur = trial
    if cur:
        cues.append(Cue(cur, cur[0].start, cur[-1].end))
    return cues


def paint_captions(img: Image.Image, cues: list[Cue], t: float, L,
                   theme: dict, y_frac: float):
    cue = next((c for c in cues if c.start - 0.15 <= t <= c.end + 0.35), None)
    if not cue:
        return
    fnt = D.font("display", L.S(0.036), 800)
    space = fnt.getlength(" ")
    widths = [fnt.getlength(w.text) for w in cue.words]
    total = sum(widths) + space * (len(cue.words) - 1)
    x = (L.w - total) / 2
    y = L.Y(y_frac)

    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    pad = L.S(0.02)
    d.rounded_rectangle([x - pad, y - pad, x + total + pad, y + fnt.size + pad],
                        radius=L.S(0.016), fill=(10, 14, 22, 170))
    base = D.hex2rgb(theme.get("panel_fg", "#ffffff"))
    hot = D.hex2rgb(theme.get("accent2", theme["accent"]))
    for w, wd in zip(cue.words, widths):
        active = w.start - 0.05 <= t <= w.end + 0.08
        col = hot if active else base
        # thin outline for legibility
        for ox, oy in ((-2, 0), (2, 0), (0, -2), (0, 2)):
            d.text((x + ox, y + oy), w.text, font=fnt, fill=(8, 10, 16, 220))
        d.text((x, y), w.text, font=fnt, fill=col + (255,))
        x += wd + space
    img.alpha_composite(layer)
