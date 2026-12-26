"""Low-level drawing helpers: fonts, easing, shapes, text layout, write-on reveal."""
from __future__ import annotations

import math
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

FONT_DIR = Path(__file__).resolve().parent.parent / "assets" / "fonts"

# Variable-font files and the axis name that controls weight.
_FONT_FILES = {
    "caveat": "Caveat.ttf",          # handwriting (whiteboard ink)
    "mono": "JetBrainsMono.ttf",     # code
    "display": "Montserrat.ttf",     # titles
    "sans": "Inter.ttf",             # body / captions
}


@lru_cache(maxsize=256)
def font(name: str, size: int, weight: int = 400) -> ImageFont.FreeTypeFont:
    """Load a cached variable font at a given pixel size and weight."""
    size = max(1, int(size))               # guard pop-anim frames where size->0
    f = ImageFont.truetype(str(FONT_DIR / _FONT_FILES[name]), size)
    try:
        f.set_variation_by_axes([weight])
    except Exception:
        pass
    return f


# ---------------------------------------------------------------- easing ----
def ease_out_cubic(t: float) -> float:
    t = clamp01(t)
    return 1 - (1 - t) ** 3


def ease_out_back(t: float) -> float:
    t = clamp01(t)
    c1, c3 = 1.70158, 2.70158
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2


def ease_in_out(t: float) -> float:
    t = clamp01(t)
    return 0.5 - 0.5 * math.cos(math.pi * t)


def clamp01(t: float) -> float:
    return 0.0 if t < 0 else 1.0 if t > 1 else t


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


# ---------------------------------------------------------------- color -----
def hex2rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))  # type: ignore


def with_alpha(rgb: tuple[int, int, int], a: float) -> tuple[int, int, int, int]:
    return (rgb[0], rgb[1], rgb[2], int(clamp01(a) * 255))


# ---------------------------------------------------------------- shapes ----
def rounded_rect(draw: ImageDraw.ImageDraw, box, radius, fill=None, outline=None,
                 width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline,
                           width=width)


def line_progress(draw: ImageDraw.ImageDraw, p0, p1, progress, fill, width=6):
    """Draw a line that extends from p0 toward p1 by `progress` (0..1)."""
    progress = clamp01(progress)
    x = lerp(p0[0], p1[0], progress)
    y = lerp(p0[1], p1[1], progress)
    draw.line([p0, (x, y)], fill=fill, width=width)
    return (x, y)


def arrow_head(draw: ImageDraw.ImageDraw, tip, direction, fill, size=22):
    """Draw a filled triangular arrow head at `tip` pointing along `direction`."""
    ang = math.atan2(direction[1], direction[0])
    for da in (math.radians(150), math.radians(-150)):
        draw.line([tip, (tip[0] + size * math.cos(ang + da),
                          tip[1] + size * math.sin(ang + da))],
                  fill=fill, width=6)


# ---------------------------------------------------------------- text ------
def wrap_lines(text: str, fnt: ImageFont.FreeTypeFont, max_w: int) -> list[str]:
    words, lines, cur = text.split(), [], ""
    for w in words:
        trial = f"{cur} {w}".strip()
        if fnt.getlength(trial) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def text_block_size(lines, fnt, line_h):
    w = max((fnt.getlength(ln) for ln in lines), default=0)
    return int(w), int(line_h * len(lines))


def draw_text_block(img: Image.Image, lines, fnt, fill, x, y, line_h,
                    anchor="la", progress=1.0, pen=None):
    """Draw multi-line text with an optional left-to-right handwriting reveal.

    progress<1 reveals ink sequentially across lines (whiteboard write-on).
    Returns the (x,y) of the current pen tip while writing, else None.
    """
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    widths = [fnt.getlength(ln) for ln in lines]
    total = sum(widths) or 1
    revealed = progress * total
    tip = None
    y0 = y - line_h * len(lines) / 2          # vertically center the block on y
    for i, ln in enumerate(lines):
        lx = x - (widths[i] if anchor == "ra" else widths[i] / 2 if anchor == "ma" else 0)
        ly = y0 + i * line_h
        if progress >= 1.0 or revealed >= widths[i]:
            d.text((lx, ly), ln, font=fnt, fill=fill)
            revealed -= widths[i]
        elif revealed <= 0:
            break
        else:
            cut = max(int(lx) + 1, int(lx + revealed))
            lh = min(int(line_h) + 6, img.size[1] - int(ly))
            sub = Image.new("RGBA", (img.size[0], lh), (0, 0, 0, 0))
            ImageDraw.Draw(sub).text((lx, 0), ln, font=fnt, fill=fill)
            region = sub.crop((0, 0, cut, lh))          # keep only written part
            layer.alpha_composite(region, (0, int(ly)))
            tip = (cut, ly + line_h * 0.5)
            revealed = 0
            break
    img.alpha_composite(layer)
    if pen and tip:
        _draw_pen(img, tip, pen)
    return tip


def _draw_pen(img, tip, color):
    d = ImageDraw.Draw(img)
    x, y = tip
    d.polygon([(x, y - 2), (x + 10, y - 26), (x + 16, y - 20)], fill=color)
