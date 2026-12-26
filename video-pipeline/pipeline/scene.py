"""Scene model and compositor.

A Scene has a theme ('whiteboard' | 'animated'), a narration string, and a list
of Elements positioned in fractional coordinates (0..1 of width/height) so the
same scene renders at any aspect ratio. Each element is scheduled with `at`
(start, as a fraction of scene duration) and `enter` (animation length, seconds).
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field

from PIL import Image, ImageDraw

from . import draw as D


# --------------------------------------------------------------- layout -----
@dataclass
class Layout:
    w: int
    h: int

    def X(self, fx: float) -> int: return int(fx * self.w)
    def Y(self, fy: float) -> int: return int(fy * self.h)
    def S(self, fs: float) -> int: return max(1, int(fs * self.h))


# --------------------------------------------------------------- themes -----
THEMES = {
    "whiteboard": {
        "bg": "#f7f4ec", "ink": "#1f2330", "accent": "#e0453b",
        "accent2": "#2f8f6b", "muted": "#8a8577", "panel": "#1b2030",
        "panel_fg": "#eef1f6", "grid": "#e7e2d5", "good": "#2f8f6b",
    },
    "animated": {
        "bg": "#0e1420", "ink": "#eef2fb", "accent": "#5b9dff",
        "accent2": "#ffb454", "muted": "#8795ad", "panel": "#161d2c",
        "panel_fg": "#dfe7f5", "grid": "#19202f", "node": "#1b2436", "good": "#3fcf8e", "danger": "#ff5d5d",
        "node_edge": "#2f3d57",
    },
}


# --------------------------------------------------------------- element ----
@dataclass
class El:
    kind: str
    at: float = 0.0            # start, fraction of scene duration
    enter: float = 0.6        # enter-anim length, seconds
    anim: str = "fade"
    p: dict = field(default_factory=dict)


@dataclass
class Scene:
    narration: str
    theme: str = "animated"
    elements: list[El] = field(default_factory=list)
    hold: float = 0.4          # extra seconds held at the end


# --------------------------------------------------------------- painting ---
def _progress(t_local: float, dur: float, el: El) -> float:
    start = el.at * dur
    if t_local < start:
        return 0.0
    if el.enter <= 0:
        return 1.0
    return D.clamp01((t_local - start) / el.enter)


def paint_background(img: Image.Image, L: Layout, th: dict):
    img.paste(D.hex2rgb(th["bg"]) + (255,), (0, 0, L.w, L.h))
    d = ImageDraw.Draw(img)
    if "grid" in th:                       # faint dot grid for depth
        gc = D.hex2rgb(th["grid"]) + (255,)
        step = L.S(0.05)
        for gy in range(step, L.h, step):
            for gx in range(step, L.w, step):
                d.ellipse([gx - 2, gy - 2, gx + 2, gy + 2], fill=gc)


def paint_scene(img: Image.Image, scene: Scene, t_local: float, dur: float,
                L: Layout):
    th = THEMES[scene.theme]
    paint_background(img, L, th)
    for el in scene.elements:
        p = _progress(t_local, dur, el)
        if p <= 0:
            continue
        _paint_el(img, el, p, t_local, dur, L, th)


def _anim_offset(anim: str, p: float):
    """Return (dx, dy, alpha, scale) for an enter animation at progress p."""
    e = D.ease_out_cubic(p)
    if anim == "slideup":
        return 0, int((1 - e) * 46), e, 1.0
    if anim == "slideleft":
        return int((1 - e) * 60), 0, e, 1.0
    if anim == "pop":
        return 0, 0, D.clamp01(p * 1.4), max(0.02, D.ease_out_back(p))
    if anim == "none":
        return 0, 0, 1.0, 1.0
    return 0, 0, e, 1.0                      # fade


def _col(th, key_or_hex: str):
    return D.hex2rgb(th.get(key_or_hex, key_or_hex))


def _paint_el(img, el, p, t_local, dur, L, th):
    k, pr = el.kind, el.p
    dx, dy, alpha, scale = _anim_offset(el.anim, p)

    if k == "text":
        fnt = D.font(pr.get("font", "sans"), int(L.S(pr["size"]) * scale),
                     pr.get("weight", 600))
        lines = pr.get("lines") or D.wrap_lines(pr["text"], fnt,
                                                 L.X(pr.get("wrap", 0.84)))
        line_h = fnt.size * pr.get("lh", 1.18)
        x, y = L.X(pr["x"]) + dx, L.Y(pr["y"]) + dy
        if el.anim == "writeon":
            D.draw_text_block(img, lines, fnt, _col(th, pr.get("color", "ink")),
                              x, y, line_h, anchor=pr.get("anchor", "ma"),
                              progress=p, pen=_col(th, pr.get("pen", "accent")))
        else:
            D.draw_text_block(img, lines, fnt,
                              D.with_alpha(_col(th, pr.get("color", "ink")), alpha),
                              x, y, line_h, anchor=pr.get("anchor", "ma"))

    elif k == "node":
        _paint_node(img, L, th, pr, alpha, scale, dy)

    elif k == "badge":
        _paint_badge(img, L, th, pr, alpha, scale, dy)

    elif k == "connector":
        _paint_connector(img, L, th, pr, p, t_local, dur)

    elif k == "code":
        _paint_code(img, L, th, pr, p, alpha)

    elif k == "meter":
        _paint_meter(img, L, th, pr, p)

    elif k == "rule":
        d = ImageDraw.Draw(img)
        y = L.Y(pr["y"])
        x1 = L.X(pr.get("x1", 0.1)); x2 = L.X(pr.get("x1", 0.1)) + int(
            (L.X(pr.get("x2", 0.9)) - L.X(pr.get("x1", 0.1))) * D.ease_out_cubic(p))
        d.line([(x1, y), (x2, y)], fill=_col(th, pr.get("color", "accent")),
               width=L.S(pr.get("w", 0.004)))


def _paint_node(img, L, th, pr, alpha, scale, dy):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cw, ch = L.X(pr["w"]) * scale, L.Y(pr["h"]) * scale
    cx, cy = L.X(pr["x"]), L.Y(pr["y"]) + dy
    box = [cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2]
    fill = D.with_alpha(_col(th, pr.get("fill", "node")), alpha)
    edge = D.with_alpha(_col(th, pr.get("edge", "node_edge")), alpha)
    rad = L.S(pr.get("radius", 0.016))
    D.rounded_rect(d, box, rad, fill=fill, outline=edge, width=L.S(0.0028))
    fnt = D.font(pr.get("font", "sans"), L.S(pr.get("size", 0.026)),
                 pr.get("weight", 600))
    lines = D.wrap_lines(pr["label"], fnt, int(cw * 0.86))
    lh = fnt.size * 1.1
    ty = cy - lh * (len(lines) - 1) / 2
    for i, ln in enumerate(lines):
        d.text((cx, ty + i * lh), ln, font=fnt, anchor="mm",
               fill=D.with_alpha(_col(th, pr.get("fg", "panel_fg")), alpha))
    img.alpha_composite(layer)


def _paint_badge(img, L, th, pr, alpha, scale, dy):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    fnt = D.font(pr.get("font", "sans"), int(L.S(pr.get("size", 0.024)) * scale),
                 pr.get("weight", 700))
    tw = fnt.getlength(pr["text"])
    padx, pady = L.S(0.016), L.S(0.011)
    cx, cy = L.X(pr["x"]), L.Y(pr["y"]) + dy
    box = [cx - tw / 2 - padx, cy - fnt.size / 2 - pady,
           cx + tw / 2 + padx, cy + fnt.size / 2 + pady]
    col = _col(th, pr.get("color", "accent"))
    if pr.get("solid", True):
        D.rounded_rect(d, box, L.S(0.02), fill=D.with_alpha(col, alpha))
        fg = D.with_alpha(_col(th, pr.get("fg", "#ffffff")), alpha)
    else:
        D.rounded_rect(d, box, L.S(0.02), outline=D.with_alpha(col, alpha),
                       width=L.S(0.0026))
        fg = D.with_alpha(col, alpha)
    d.text((cx, cy), pr["text"], font=fnt, anchor="mm", fill=fg)
    img.alpha_composite(layer)


def _paint_connector(img, L, th, pr, p, t_local, dur):
    d = ImageDraw.Draw(img)
    p0 = (L.X(pr["x0"]), L.Y(pr["y0"]))
    p1 = (L.X(pr["x1"]), L.Y(pr["y1"]))
    col = _col(th, pr.get("color", "accent"))
    e = D.ease_out_cubic(p)
    width = L.S(pr.get("w", 0.0045))
    tip = D.line_progress(d, p0, p1, e, col, width)
    if e >= 0.999:
        D.arrow_head(d, p1, (p1[0] - p0[0], p1[1] - p0[1]), col,
                     size=L.S(pr.get("head", 0.018)))
        if pr.get("pulse"):                 # moving data-flow dot
            ph = (t_local * pr.get("pulse_speed", 0.9)) % 1.0
            px = D.lerp(p0[0], p1[0], ph); py = D.lerp(p0[1], p1[1], ph)
            r = L.S(0.008)
            d.ellipse([px - r, py - r, px + r, py + r],
                      fill=_col(th, pr.get("pulse_color", "accent2")))


def _paint_code(img, L, th, pr, p, alpha):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    lines = pr["lines"]
    fnt = D.font("mono", L.S(pr.get("size", 0.026)), pr.get("weight", 500))
    lh = fnt.size * 1.5
    padx, pady = L.S(0.03), L.S(0.028)
    bw = L.X(pr.get("w", 0.86))
    bh = int(lh * len(lines) + pady * 2)
    bx = L.X(pr["x"]) - bw // 2
    by = L.Y(pr["y"])
    D.rounded_rect(d, [bx, by, bx + bw, by + bh], L.S(0.02),
                   fill=D.with_alpha(_col(th, "panel"), alpha),
                   outline=D.with_alpha(_col(th, th.get("node_edge", "muted")), alpha),
                   width=L.S(0.0022))
    # window dots
    for i, c in enumerate(("#ff5f56", "#ffbd2e", "#27c93f")):
        cxx = bx + padx + i * L.S(0.026)
        d.ellipse([cxx, by + pady - L.S(0.004), cxx + L.S(0.016),
                   by + pady + L.S(0.012)], fill=D.with_alpha(D.hex2rgb(c), alpha))
    n_show = p * len(lines)                 # reveal line by line
    ty = by + pady + L.S(0.03)
    for i, (txt, col) in enumerate(lines):
        if i >= n_show:
            break
        la = D.clamp01((n_show - i)) * alpha
        d.text((bx + padx, ty + i * lh), txt, font=fnt,
               fill=D.with_alpha(_col(th, col), la))
    img.alpha_composite(layer)


def _paint_meter(img, L, th, pr, p):
    d = ImageDraw.Draw(img)
    cx, cy = L.X(pr["x"]), L.Y(pr["y"])
    r = L.S(pr.get("r", 0.12))
    width = L.S(0.016)
    val = pr.get("value", 9.2) / 10.0
    box = [cx - r, cy - r, cx + r, cy + r]
    d.arc(box, 135, 135 + 270, fill=_col(th, "grid"), width=width)
    sweep = 270 * val * D.ease_out_cubic(p)
    d.arc(box, 135, 135 + sweep, fill=_col(th, pr.get("color", "accent")),
          width=width)
    shown = pr.get("value", 9.2) * D.ease_out_cubic(p)
    fnt = D.font("display", L.S(0.09), 800)
    d.text((cx, cy - L.S(0.01)), f"{shown:.1f}", font=fnt, anchor="mm",
           fill=_col(th, "ink"))
    fs = D.font("sans", L.S(0.022), 700)
    d.text((cx, cy + L.S(0.055)), pr.get("label", "CVSS"), font=fs, anchor="mm",
           fill=_col(th, "muted"))
