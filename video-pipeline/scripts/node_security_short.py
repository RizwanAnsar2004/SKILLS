"""Technical short: Node.js October 2026 critical security release (CVE-2026-111497).

Defensive/educational explainer on the Brotli decoder RCE ("Node2Shell") — what it is,
impact, affected versions, how to remediate. No exploitation detail.
Tone: Gen-Z LITE (light slang sprinkle, no emoji — it's spoken).
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from pipeline.build import VideoConfig, build          # noqa: E402
from pipeline.scene import El, Scene                    # noqa: E402


def scenes() -> list[Scene]:
    return [
        # 1 — hook ---------------------------------------------------------
        Scene(theme="animated", hold=0.25, narration=(
            "ok real quick. if you run Node.js, you'll wanna see this. one "
            "compressed response can let an attacker run code on your server. "
            "no login needed."),
            elements=[
                El("badge", at=0.02, enter=0.5, anim="pop",
                   p={"text": "NODE.JS · OCT 2026", "x": 0.5, "y": 0.24,
                      "color": "accent2", "fg": "#0e1420", "size": 0.024}),
                El("text", at=0.14, enter=0.5, anim="pop",
                   p={"text": "Brotli", "x": 0.5, "y": 0.37, "font": "display",
                      "weight": 800, "size": 0.11, "color": "ink"}),
                El("text", at=0.42, enter=0.5, anim="slideup",
                   p={"text": "= remote code execution", "x": 0.5, "y": 0.53,
                      "font": "display", "weight": 800, "size": 0.05,
                      "color": "danger", "wrap": 0.9}),
                El("badge", at=0.72, enter=0.4, anim="pop",
                   p={"text": "one response. no login.", "x": 0.5, "y": 0.66,
                      "color": "danger", "fg": "#ffffff", "size": 0.03}),
            ]),

        # 2 — the bug ------------------------------------------------------
        Scene(theme="animated", narration=(
            "so it's a critical bug buried deep in Node's Brotli decoder. "
            "that's the bit that unpacks compressed data."),
            elements=[
                El("text", at=0.02, enter=0.5, anim="slideup",
                   p={"text": "The bug", "x": 0.5, "y": 0.16, "font": "display",
                      "weight": 800, "size": 0.044}),
                El("node", at=0.3, enter=0.6, anim="pop",
                   p={"label": "CVE-2026-111497\nBrotli decoder — OOB write",
                      "x": 0.5, "y": 0.44, "w": 0.78, "h": 0.16, "size": 0.029,
                      "fg": "accent"}),
                El("badge", at=0.62, enter=0.5, anim="pop",
                   p={"text": "+ 9 more CVEs", "x": 0.5, "y": 0.64,
                      "color": "accent2", "fg": "#0e1420", "size": 0.028}),
            ]),

        # 3 — severity -----------------------------------------------------
        Scene(theme="animated", narration=(
            "it's rated around nine point two. critical. we're talking remote "
            "code execution, and leaking memory. tokens, secrets, whatever's "
            "in there."),
            elements=[
                El("meter", at=0.1, enter=1.4, anim="none",
                   p={"x": 0.5, "y": 0.34, "r": 0.13, "value": 9.2,
                      "label": "CVSS v4.0", "color": "accent"}),
                El("badge", at=0.55, enter=0.5, anim="pop",
                   p={"text": "Remote code execution", "x": 0.5, "y": 0.6,
                      "color": "accent", "fg": "#ffffff", "size": 0.03}),
                El("badge", at=0.72, enter=0.5, anim="pop",
                   p={"text": "Memory disclosure", "x": 0.5, "y": 0.69,
                      "color": "accent2", "fg": "#0e1420", "size": 0.03}),
            ]),

        # 4 — root cause (whiteboard) --------------------------------------
        Scene(theme="whiteboard", narration=(
            "so how? when Node decompresses Brotli data it doesn't control, "
            "the decoder writes past the end of a buffer. that corrupts "
            "memory, and that's the opening."),
            elements=[
                El("text", at=0.02, enter=0.8, anim="writeon",
                   p={"text": "Root cause", "x": 0.5, "y": 0.1, "font": "caveat",
                      "weight": 700, "size": 0.06, "color": "accent"}),
                El("node", at=0.25, enter=0.5, anim="pop",
                   p={"label": "Decompress Brotli input", "x": 0.35, "y": 0.34,
                      "w": 0.58, "h": 0.1, "fill": "panel", "fg": "panel_fg",
                      "edge": "muted", "size": 0.026}),
                El("connector", at=0.45, enter=0.5,
                   p={"x0": 0.35, "y0": 0.4, "x1": 0.35, "y1": 0.5,
                      "color": "accent"}),
                El("text", at=0.52, enter=0.8, anim="writeon",
                   p={"text": "writes past the buffer", "x": 0.5, "y": 0.52,
                      "font": "caveat", "weight": 600, "size": 0.044,
                      "color": "ink"}),
                El("node", at=0.72, enter=0.5, anim="pop",
                   p={"label": "Memory corrupted", "x": 0.5, "y": 0.72,
                      "w": 0.7, "h": 0.12, "fill": "#e0453b", "fg": "#ffffff",
                      "edge": "#e0453b", "size": 0.03}),
            ]),

        # 5 — why you're exposed (whiteboard) ------------------------------
        Scene(theme="whiteboard", narration=(
            "and here's the catch. Node's built-in fetch asks for Brotli by "
            "default. Express 5 auto-decompresses it too. so if your app pulls "
            "untrusted URLs or bodies, you're exposed, ngl."),
            elements=[
                El("text", at=0.02, enter=0.8, anim="writeon",
                   p={"text": "Why you're exposed", "x": 0.5, "y": 0.1,
                      "font": "caveat", "weight": 700, "size": 0.054,
                      "color": "accent"}),
                El("node", at=0.22, enter=0.5, anim="pop",
                   p={"label": "fetch() asks for br", "x": 0.28, "y": 0.4,
                      "w": 0.44, "h": 0.12, "fill": "panel", "fg": "panel_fg",
                      "edge": "muted", "size": 0.025}),
                El("node", at=0.4, enter=0.5, anim="pop",
                   p={"label": "Express 5 auto-decompress", "x": 0.72, "y": 0.4,
                      "w": 0.46, "h": 0.12, "fill": "panel", "fg": "panel_fg",
                      "edge": "muted", "size": 0.023}),
                El("text", at=0.66, enter=0.7, anim="writeon",
                   p={"text": "untrusted data = exposed", "x": 0.5, "y": 0.56,
                      "font": "caveat", "size": 0.04, "color": "muted"}),
                El("badge", at=0.82, enter=0.5, anim="pop",
                   p={"text": "out-of-bounds write", "x": 0.5, "y": 0.68,
                      "color": "accent", "fg": "#ffffff", "size": 0.032}),
            ]),

        # 6 — affected -----------------------------------------------------
        Scene(theme="animated", narration=(
            "rough part. it hits every supported release line. and Node twenty "
            "and twenty-five don't get a fix at all."),
            elements=[
                El("text", at=0.02, enter=0.6, anim="slideup",
                   p={"text": "Who is affected", "x": 0.5, "y": 0.18,
                      "font": "display", "weight": 800, "size": 0.044}),
                El("code", at=0.3, enter=1.0, anim="fade",
                   p={"x": 0.5, "y": 0.34, "w": 0.86, "size": 0.03, "lines": [
                       ("# vulnerable", "muted"),
                       ("Node 22.x · 24.x · 26.x", "accent"),
                       ("", "muted"),
                       ("Node 20 & 25: no fix.", "muted"),
                   ]}),
            ]),

        # 7 — patched ------------------------------------------------------
        Scene(theme="animated", narration=(
            "good news, the fix is easy. just update to twenty-two point "
            "twenty-three point four, twenty-four point twenty-two point one, "
            "or twenty-six point twelve point one."),
            elements=[
                El("text", at=0.02, enter=0.6, anim="slideup",
                   p={"text": "Patched in", "x": 0.5, "y": 0.18, "font": "display",
                      "weight": 800, "size": 0.044, "color": "accent2"}),
                El("code", at=0.28, enter=1.0, anim="fade",
                   p={"x": 0.5, "y": 0.34, "w": 0.86, "size": 0.032, "lines": [
                       ("Node 22.23.4", "good"),
                       ("Node 24.22.1", "good"),
                       ("Node 26.12.1", "good"),
                   ]}),
            ]),

        # 8 — mitigation (whiteboard) --------------------------------------
        Scene(theme="whiteboard", narration=(
            "there's no real workaround on this one. best you can do as a "
            "stopgap is not decompress untrusted Brotli. but honestly, just "
            "upgrade and restart."),
            elements=[
                El("text", at=0.02, enter=0.8, anim="writeon",
                   p={"text": "No real workaround", "x": 0.5, "y": 0.11,
                      "font": "caveat", "weight": 700, "size": 0.052,
                      "color": "accent"}),
                El("code", at=0.3, enter=1.0, anim="fade",
                   p={"x": 0.5, "y": 0.32, "w": 0.88, "size": 0.028, "lines": [
                       ("# stopgap only", "muted"),
                       ("- don't decompress untrusted br", "panel_fg"),
                       ("- drop 'Accept-Encoding: br'", "panel_fg"),
                       ("# real fix:", "muted"),
                       ("upgrade + restart", "good"),
                   ]}),
                El("text", at=0.82, enter=0.6, anim="writeon",
                   p={"text": "just upgrade", "x": 0.5, "y": 0.72,
                      "font": "caveat", "size": 0.04, "color": "ink"}),
            ]),

        # 9 — outro --------------------------------------------------------
        Scene(theme="animated", narration=(
            "so do it now. update, restart, and check your version with node "
            "dash v. follow for more breakdowns like this."),
            elements=[
                El("text", at=0.04, enter=0.7, anim="slideup",
                   p={"text": "Update. Restart. Verify.", "x": 0.5, "y": 0.34,
                      "font": "display", "weight": 800, "size": 0.056}),
                El("code", at=0.4, enter=0.8, anim="fade",
                   p={"x": 0.5, "y": 0.5, "w": 0.7, "size": 0.034,
                      "lines": [("node -v", "good")]}),
                El("badge", at=0.72, enter=0.5, anim="pop",
                   p={"text": "Follow for more", "x": 0.5, "y": 0.66,
                      "color": "accent", "fg": "#ffffff", "size": 0.028}),
            ]),
    ]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--aspect", default="9:16", choices=["9:16", "16:9"])
    ap.add_argument("--voice", default="en-US-AndrewMultilingualNeural")
    ap.add_argument("--engine", default="edge", choices=["edge", "chatterbox"])
    ap.add_argument("--ref-voice", default=None)
    ap.add_argument("--no-captions", action="store_true")
    ap.add_argument("--out", default=str(ROOT / "out" / "node_security_short.mp4"))
    a = ap.parse_args()
    cfg = VideoConfig(scenes=scenes(), voice=a.voice, aspect=a.aspect,
                      engine=a.engine, ref_voice=a.ref_voice,
                      captions=not a.no_captions, out=Path(a.out))
    build(cfg, ROOT / "out" / "work_node")


if __name__ == "__main__":
    main()
