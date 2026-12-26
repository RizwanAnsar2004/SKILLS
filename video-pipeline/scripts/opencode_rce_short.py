"""Technical short: OpenCode local-server RCE (CVE-2026-22812).

Defensive/educational explainer — OpenCode (open-source AI coding agent) ran an
unauthenticated local HTTP server with permissive CORS, so any website could drive it
into running shell commands as the user. Fixed in 1.0.216. No exploitation detail.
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
            "ok real quick. if you use OpenCode, the AI coding agent, heads "
            "up. a while back, any website you opened could run commands on "
            "your machine. yeah, really."),
            elements=[
                El("badge", at=0.02, enter=0.5, anim="pop",
                   p={"text": "OPENCODE · CVE-2026-22812", "x": 0.5, "y": 0.24,
                      "color": "accent2", "fg": "#0e1420", "size": 0.022}),
                El("text", at=0.14, enter=0.5, anim="pop",
                   p={"text": "Any website", "x": 0.5, "y": 0.4, "font": "display",
                      "weight": 800, "size": 0.072, "color": "ink", "wrap": 0.95}),
                El("text", at=0.42, enter=0.5, anim="slideup",
                   p={"text": "= code on your machine", "x": 0.5, "y": 0.54,
                      "font": "display", "weight": 800, "size": 0.048,
                      "color": "danger", "wrap": 0.92}),
                El("badge", at=0.72, enter=0.4, anim="pop",
                   p={"text": "no click needed", "x": 0.5, "y": 0.66,
                      "color": "danger", "fg": "#ffffff", "size": 0.03}),
            ]),

        # 2 — the bug ------------------------------------------------------
        Scene(theme="animated", narration=(
            "so here's the deal. OpenCode ran a little web server on your own "
            "computer. problem is, it had no authentication."),
            elements=[
                El("text", at=0.02, enter=0.5, anim="slideup",
                   p={"text": "The bug", "x": 0.5, "y": 0.16, "font": "display",
                      "weight": 800, "size": 0.044}),
                El("node", at=0.3, enter=0.6, anim="pop",
                   p={"label": "Local HTTP server\non your machine", "x": 0.5,
                      "y": 0.42, "w": 0.72, "h": 0.15, "size": 0.03,
                      "fg": "panel_fg"}),
                El("badge", at=0.64, enter=0.5, anim="pop",
                   p={"text": "no authentication", "x": 0.5, "y": 0.62,
                      "color": "danger", "fg": "#ffffff", "size": 0.03}),
            ]),

        # 3 — severity -----------------------------------------------------
        Scene(theme="animated", narration=(
            "it's rated eight point eight. high. that means full command "
            "execution, as you, on your box."),
            elements=[
                El("meter", at=0.1, enter=1.4, anim="none",
                   p={"x": 0.5, "y": 0.36, "r": 0.13, "value": 8.8,
                      "label": "CVSS v3.1", "color": "accent"}),
                El("badge", at=0.6, enter=0.5, anim="pop",
                   p={"text": "Shell execution as you", "x": 0.5, "y": 0.64,
                      "color": "accent", "fg": "#ffffff", "size": 0.03}),
            ]),

        # 4 — root cause (whiteboard) --------------------------------------
        Scene(theme="whiteboard", narration=(
            "so how? the local server had permissive CORS. so any website's "
            "JavaScript could talk to it, and tell the agent to run shell "
            "commands."),
            elements=[
                El("text", at=0.02, enter=0.8, anim="writeon",
                   p={"text": "How it works", "x": 0.5, "y": 0.1, "font": "caveat",
                      "weight": 700, "size": 0.06, "color": "accent"}),
                El("node", at=0.22, enter=0.5, anim="pop",
                   p={"label": "Website JS", "x": 0.27, "y": 0.38, "w": 0.4,
                      "h": 0.12, "fill": "panel", "fg": "panel_fg",
                      "edge": "muted", "size": 0.026}),
                El("connector", at=0.42, enter=0.6,
                   p={"x0": 0.47, "y0": 0.38, "x1": 0.53, "y1": 0.38,
                      "color": "accent", "pulse": True, "pulse_speed": 0.7}),
                El("node", at=0.5, enter=0.5, anim="pop",
                   p={"label": "Local server (open CORS)", "x": 0.73, "y": 0.38,
                      "w": 0.46, "h": 0.12, "fill": "panel", "fg": "panel_fg",
                      "edge": "muted", "size": 0.023}),
                El("node", at=0.72, enter=0.5, anim="pop",
                   p={"label": "runs shell commands", "x": 0.5, "y": 0.6,
                      "w": 0.7, "h": 0.12, "fill": "#e0453b", "fg": "#ffffff",
                      "edge": "#e0453b", "size": 0.028}),
            ]),

        # 5 — why scary (whiteboard) ---------------------------------------
        Scene(theme="whiteboard", narration=(
            "and that's the scary part. you just visit a page. no install, no "
            "click. it runs code as you."),
            elements=[
                El("text", at=0.02, enter=0.8, anim="writeon",
                   p={"text": "Why it's scary", "x": 0.5, "y": 0.12,
                      "font": "caveat", "weight": 700, "size": 0.056,
                      "color": "accent"}),
                El("text", at=0.3, enter=0.9, anim="writeon",
                   p={"text": "just visit a page ->", "x": 0.5, "y": 0.4,
                      "font": "caveat", "weight": 600, "size": 0.05,
                      "color": "ink"}),
                El("badge", at=0.68, enter=0.5, anim="pop",
                   p={"text": "no install · no click", "x": 0.5, "y": 0.58,
                      "color": "accent", "fg": "#ffffff", "size": 0.032}),
            ]),

        # 6 — affected -----------------------------------------------------
        Scene(theme="animated", narration=(
            "this one hit every version before one point oh point two "
            "sixteen."),
            elements=[
                El("text", at=0.02, enter=0.6, anim="slideup",
                   p={"text": "Who is affected", "x": 0.5, "y": 0.2,
                      "font": "display", "weight": 800, "size": 0.044}),
                El("code", at=0.3, enter=1.0, anim="fade",
                   p={"x": 0.5, "y": 0.4, "w": 0.82, "size": 0.034, "lines": [
                       ("# vulnerable", "muted"),
                       ("OpenCode < 1.0.216", "accent"),
                   ]}),
            ]),

        # 7 — patched ------------------------------------------------------
        Scene(theme="animated", narration=(
            "the fix is easy. update to one point oh point two sixteen or "
            "later. and honestly, just stay on the latest."),
            elements=[
                El("text", at=0.02, enter=0.6, anim="slideup",
                   p={"text": "Patched in", "x": 0.5, "y": 0.2, "font": "display",
                      "weight": 800, "size": 0.044, "color": "accent2"}),
                El("code", at=0.28, enter=1.0, anim="fade",
                   p={"x": 0.5, "y": 0.4, "w": 0.82, "size": 0.036, "lines": [
                       ("OpenCode 1.0.216+", "good"),
                       ("→ stay on latest", "good"),
                   ]}),
            ]),

        # 8 — stopgap (whiteboard) -----------------------------------------
        Scene(theme="whiteboard", narration=(
            "as a stopgap, close OpenCode when you're not using it, and "
            "firewall that local port. but updating is the real fix."),
            elements=[
                El("text", at=0.02, enter=0.8, anim="writeon",
                   p={"text": "If you can't update yet", "x": 0.5, "y": 0.11,
                      "font": "caveat", "weight": 700, "size": 0.05,
                      "color": "accent"}),
                El("code", at=0.3, enter=1.0, anim="fade",
                   p={"x": 0.5, "y": 0.32, "w": 0.88, "size": 0.029, "lines": [
                       ("# stopgap only", "muted"),
                       ("- close OpenCode when idle", "panel_fg"),
                       ("- firewall the local port", "panel_fg"),
                       ("# real fix: update", "good"),
                   ]}),
                El("text", at=0.82, enter=0.6, anim="writeon",
                   p={"text": "just update", "x": 0.5, "y": 0.7, "font": "caveat",
                      "size": 0.04, "color": "ink"}),
            ]),

        # 9 — outro --------------------------------------------------------
        Scene(theme="animated", narration=(
            "so do it now. update, restart, check your version. and heads up, "
            "there've been newer flaws too, so keep it current. follow for "
            "more."),
            elements=[
                El("text", at=0.04, enter=0.7, anim="slideup",
                   p={"text": "Update. Restart. Verify.", "x": 0.5, "y": 0.36,
                      "font": "display", "weight": 800, "size": 0.052,
                      "wrap": 0.92}),
                El("text", at=0.4, enter=0.5, anim="fade",
                   p={"text": "newer flaws exist — stay current", "x": 0.5,
                      "y": 0.5, "size": 0.028, "color": "muted", "weight": 600,
                      "wrap": 0.9}),
                El("badge", at=0.7, enter=0.5, anim="pop",
                   p={"text": "Follow for more", "x": 0.5, "y": 0.62,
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
    ap.add_argument("--out", default=str(ROOT / "out" / "opencode_rce_short.mp4"))
    a = ap.parse_args()
    cfg = VideoConfig(scenes=scenes(), voice=a.voice, aspect=a.aspect,
                      engine=a.engine, ref_voice=a.ref_voice,
                      captions=not a.no_captions, out=Path(a.out))
    build(cfg, ROOT / "out" / "work_opencode")


if __name__ == "__main__":
    main()
