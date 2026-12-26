"""Technical short: PHP's October 2026 critical security release (CVE-2026-109618/109619).

Defensive/educational explainer — what the flaws are, their impact, affected
versions, and how to remediate. No exploitation detail.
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
        # 1 — hook / title -------------------------------------------------
        Scene(theme="animated", hold=0.25, narration=(
            "ok so here's the tea. if you run anything on PHP, stop scrolling "
            "right now. some rando can straight up take over your whole server "
            "with one request. no login, no password. big yikes."),
            elements=[
                El("text", at=0.02, enter=0.45, anim="pop",
                   p={"text": "70%", "x": 0.5, "y": 0.26, "font": "display",
                      "weight": 800, "size": 0.16, "color": "ink"}),
                El("text", at=0.12, enter=0.5, anim="fade",
                   p={"text": "of the web runs on PHP", "x": 0.5, "y": 0.4,
                      "size": 0.034, "color": "muted", "weight": 600}),
                El("text", at=0.42, enter=0.5, anim="slideup",
                   p={"text": "1 request = full takeover", "x": 0.5, "y": 0.56,
                      "font": "display", "weight": 800, "size": 0.058,
                      "color": "danger", "wrap": 0.9}),
                El("badge", at=0.72, enter=0.4, anim="pop",
                   p={"text": "No login.  No password.", "x": 0.5, "y": 0.68,
                      "color": "danger", "fg": "#ffffff", "size": 0.03}),
            ]),

        # 2 — the two CVEs -------------------------------------------------
        Scene(theme="animated", narration=(
            "so basically there's two separate bugs chilling deep in PHP's "
            "core. and bro, both of them are critical. not mid. critical."),
            elements=[
                El("text", at=0.02, enter=0.5, anim="slideup",
                   p={"text": "Two core CVEs", "x": 0.5, "y": 0.16,
                      "font": "display", "weight": 800, "size": 0.044}),
                El("node", at=0.28, enter=0.6, anim="pop",
                   p={"label": "CVE-2026-109618\nOOM corruption", "x": 0.5,
                      "y": 0.4, "w": 0.74, "h": 0.14, "size": 0.03,
                      "fg": "accent"}),
                El("node", at=0.55, enter=0.6, anim="pop",
                   p={"label": "CVE-2026-109619\nstale global state", "x": 0.5,
                      "y": 0.62, "w": 0.74, "h": 0.14, "size": 0.03,
                      "fg": "accent2"}),
            ]),

        # 3 — severity -----------------------------------------------------
        Scene(theme="animated", narration=(
            "we're talking a nine point two outta ten. an attacker runs their "
            "own code on your box, and reads whatever's in memory. passwords, "
            "tokens, API keys. yeah, it's giving disaster."),
            elements=[
                El("meter", at=0.1, enter=1.4, anim="none",
                   p={"x": 0.5, "y": 0.34, "r": 0.13, "value": 9.2,
                      "label": "CVSS v4.0", "color": "accent"}),
                El("badge", at=0.55, enter=0.5, anim="pop",
                   p={"text": "Unauthenticated RCE", "x": 0.5, "y": 0.6,
                      "color": "accent", "fg": "#ffffff", "size": 0.03}),
                El("badge", at=0.72, enter=0.5, anim="pop",
                   p={"text": "Memory disclosure", "x": 0.5, "y": 0.69,
                      "color": "accent2", "fg": "#0e1420", "size": 0.03}),
            ]),

        # 4 — root cause (whiteboard) --------------------------------------
        Scene(theme="whiteboard", narration=(
            "ok so how does this even happen? when PHP runs outta memory "
            "mid-request, it just bails. but here's the ick. sometimes it "
            "bails while that request is only half set up."),
            elements=[
                El("text", at=0.02, enter=0.8, anim="writeon",
                   p={"text": "Root cause", "x": 0.5, "y": 0.1,
                      "font": "caveat", "weight": 700, "size": 0.06,
                      "color": "accent"}),
                El("node", at=0.25, enter=0.5, anim="pop",
                   p={"label": "Request starts", "x": 0.3, "y": 0.34,
                      "w": 0.44, "h": 0.1, "fill": "panel", "fg": "panel_fg",
                      "edge": "muted", "size": 0.026}),
                El("connector", at=0.45, enter=0.5,
                   p={"x0": 0.3, "y0": 0.4, "x1": 0.3, "y1": 0.5,
                      "color": "accent"}),
                El("text", at=0.52, enter=0.8, anim="writeon",
                   p={"text": "Out of memory -> abort", "x": 0.5, "y": 0.52,
                      "font": "caveat", "weight": 600, "size": 0.044,
                      "color": "ink"}),
                El("node", at=0.72, enter=0.5, anim="pop",
                   p={"label": "State only half-initialized", "x": 0.5,
                      "y": 0.72, "w": 0.8, "h": 0.12, "fill": "#e0453b",
                      "fg": "#ffffff", "edge": "#e0453b", "size": 0.028}),
            ]),

        # 5 — worker reuse / UAF (whiteboard) ------------------------------
        Scene(theme="whiteboard", narration=(
            "and here's the part that's actually unhinged. PHP keeps its "
            "workers alive and reuses em. so that broken, half-freed state "
            "leaks straight into the next request. that's a use-after-free, "
            "no cap."),
            elements=[
                El("text", at=0.02, enter=0.8, anim="writeon",
                   p={"text": "Why it's dangerous", "x": 0.5, "y": 0.1,
                      "font": "caveat", "weight": 700, "size": 0.056,
                      "color": "accent"}),
                El("node", at=0.22, enter=0.5, anim="pop",
                   p={"label": "Request 1", "x": 0.27, "y": 0.4, "w": 0.4,
                      "h": 0.12, "fill": "panel", "fg": "panel_fg",
                      "edge": "muted", "size": 0.028}),
                El("node", at=0.4, enter=0.5, anim="pop",
                   p={"label": "Request 2", "x": 0.73, "y": 0.4, "w": 0.4,
                      "h": 0.12, "fill": "panel", "fg": "panel_fg",
                      "edge": "muted", "size": 0.028}),
                El("connector", at=0.55, enter=0.6,
                   p={"x0": 0.47, "y0": 0.4, "x1": 0.53, "y1": 0.4,
                      "color": "accent", "pulse": True, "pulse_speed": 0.7}),
                El("text", at=0.66, enter=0.7, anim="writeon",
                   p={"text": "stale state reused", "x": 0.5, "y": 0.52,
                      "font": "caveat", "size": 0.04, "color": "muted"}),
                El("badge", at=0.82, enter=0.5, anim="pop",
                   p={"text": "use-after-free", "x": 0.5, "y": 0.68,
                      "color": "accent", "fg": "#ffffff", "size": 0.034}),
            ]),

        # 6 — affected versions -------------------------------------------
        Scene(theme="animated", narration=(
            "worst part? this goes way back. like almost every PHP version is "
            "cooked. from five point four, all the way up to eight point five "
            "point eleven."),
            elements=[
                El("text", at=0.02, enter=0.6, anim="slideup",
                   p={"text": "Who is affected", "x": 0.5, "y": 0.18,
                      "font": "display", "weight": 800, "size": 0.044}),
                El("code", at=0.3, enter=1.0, anim="fade",
                   p={"x": 0.5, "y": 0.34, "w": 0.86, "size": 0.03, "lines": [
                       ("# vulnerable", "muted"),
                       ("PHP 5.4  ->  8.5.11", "accent"),
                       ("", "muted"),
                       ("PHP 8.1 and older: EOL,", "muted"),
                       ("no official fix.", "muted"),
                   ]}),
            ]),

        # 7 — patched versions --------------------------------------------
        Scene(theme="animated", narration=(
            "aight good news, the fix is lowkey easy. just update to the "
            "latest patch on your branch. eight point five point twelve, "
            "eight point four point twenty-seven, eight point three point "
            "thirty-six, or eight point two point thirty-five. say less."),
            elements=[
                El("text", at=0.02, enter=0.6, anim="slideup",
                   p={"text": "Patched in", "x": 0.5, "y": 0.18,
                      "font": "display", "weight": 800, "size": 0.044,
                      "color": "accent2"}),
                El("code", at=0.28, enter=1.0, anim="fade",
                   p={"x": 0.5, "y": 0.32, "w": 0.86, "size": 0.032, "lines": [
                       ("PHP 8.5.12", "good"),
                       ("PHP 8.4.27", "good"),
                       ("PHP 8.3.36", "good"),
                       ("PHP 8.2.35", "good"),
                   ]}),
            ]),

        # 8 — mitigations (whiteboard, defensive config) -------------------
        Scene(theme="whiteboard", narration=(
            "can't patch right now? you can buy a lil time. drop your post max "
            "size, kill session upload progress and fatal error backtraces. "
            "but ngl that's a band-aid. patching is the only real fix."),
            elements=[
                El("text", at=0.02, enter=0.8, anim="writeon",
                   p={"text": "If you can't patch yet", "x": 0.5, "y": 0.11,
                      "font": "caveat", "weight": 700, "size": 0.052,
                      "color": "accent"}),
                El("code", at=0.3, enter=1.0, anim="fade",
                   p={"x": 0.5, "y": 0.3, "w": 0.88, "size": 0.028, "lines": [
                       ("; php.ini (stopgap only)", "muted"),
                       ("post_max_size = 8M", "panel_fg"),
                       ("session.upload_progress.enabled = 0", "panel_fg"),
                       ("fatal_error_backtraces = 0  ; PHP 8.5", "panel_fg"),
                   ]}),
                El("text", at=0.78, enter=0.7, anim="writeon",
                   p={"text": "then restart every worker", "x": 0.5, "y": 0.68,
                      "font": "caveat", "size": 0.038, "color": "ink"}),
            ]),

        # 9 — outro --------------------------------------------------------
        Scene(theme="animated", narration=(
            "so do it now bro. update, restart your workers, check your "
            "version. and follow for more breakdowns like this. periodt."),
            elements=[
                El("text", at=0.04, enter=0.7, anim="slideup",
                   p={"text": "Patch. Restart. Verify.", "x": 0.5, "y": 0.34,
                      "font": "display", "weight": 800, "size": 0.058}),
                El("code", at=0.4, enter=0.8, anim="fade",
                   p={"x": 0.5, "y": 0.5, "w": 0.7, "size": 0.034,
                      "lines": [("php -v", "good")]}),
                El("badge", at=0.72, enter=0.5, anim="pop",
                   p={"text": "Follow for more security breakdowns", "x": 0.5,
                      "y": 0.66, "color": "accent", "fg": "#ffffff",
                      "size": 0.026}),
            ]),
    ]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--aspect", default="9:16", choices=["9:16", "16:9"])
    ap.add_argument("--voice", default="en-US-AndrewMultilingualNeural")
    ap.add_argument("--engine", default="edge", choices=["edge", "chatterbox"])
    ap.add_argument("--ref-voice", default=None,
                    help="chatterbox: reference wav to clone a voice")
    ap.add_argument("--no-captions", action="store_true")
    ap.add_argument("--out", default=str(ROOT / "out" / "php_security_short.mp4"))
    a = ap.parse_args()
    cfg = VideoConfig(scenes=scenes(), voice=a.voice, aspect=a.aspect,
                      engine=a.engine, ref_voice=a.ref_voice,
                      captions=not a.no_captions, out=Path(a.out))
    build(cfg, ROOT / "out" / "work")


if __name__ == "__main__":
    main()
