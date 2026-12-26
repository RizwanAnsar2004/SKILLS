"""Technical short: OpenCode Console breach — stolen AI provider API keys (Oct 2026).

Defensive/actionable explainer — attackers breached OpenCode's hosted Console and stole
users' saved third-party AI provider keys (OpenAI/Anthropic/Google), running up charges
("distillation attack"). Local-only keys were NOT exposed. Vendor breach, NOT a code CVE.
Factual/measured framing; no exploitation detail.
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
            "ok real quick. if you saved your AI provider keys in OpenCode "
            "Console, go revoke them right now. people are getting charged "
            "over a thousand dollars overnight."),
            elements=[
                El("badge", at=0.02, enter=0.5, anim="pop",
                   p={"text": "OPENCODE CONSOLE · OCT 2026", "x": 0.5, "y": 0.24,
                      "color": "accent2", "fg": "#0e1420", "size": 0.021}),
                El("text", at=0.14, enter=0.5, anim="pop",
                   p={"text": "$1,700", "x": 0.5, "y": 0.39, "font": "display",
                      "weight": 800, "size": 0.12, "color": "danger"}),
                El("text", at=0.42, enter=0.5, anim="slideup",
                   p={"text": "overnight. stolen keys.", "x": 0.5, "y": 0.53,
                      "font": "display", "weight": 800, "size": 0.046,
                      "color": "ink", "wrap": 0.92}),
                El("badge", at=0.72, enter=0.4, anim="pop",
                   p={"text": "revoke yours now", "x": 0.5, "y": 0.65,
                      "color": "danger", "fg": "#ffffff", "size": 0.03}),
            ]),

        # 2 — what happened ------------------------------------------------
        Scene(theme="animated", narration=(
            "so OpenCode disclosed a breach. attackers hit an old system they "
            "were decommissioning, and grabbed the provider keys people had "
            "saved in Console."),
            elements=[
                El("text", at=0.02, enter=0.5, anim="slideup",
                   p={"text": "What happened", "x": 0.5, "y": 0.16,
                      "font": "display", "weight": 800, "size": 0.044}),
                El("node", at=0.3, enter=0.6, anim="pop",
                   p={"label": "Legacy Console system", "x": 0.5, "y": 0.42,
                      "w": 0.74, "h": 0.13, "size": 0.03, "fg": "panel_fg"}),
                El("badge", at=0.62, enter=0.5, anim="pop",
                   p={"text": "saved API keys stolen", "x": 0.5, "y": 0.62,
                      "color": "danger", "fg": "#ffffff", "size": 0.028}),
            ]),

        # 3 — what was stolen ----------------------------------------------
        Scene(theme="animated", narration=(
            "we're talking your OpenAI, Anthropic, and Google keys. the ones "
            "you connected in the hosted console."),
            elements=[
                El("text", at=0.02, enter=0.5, anim="slideup",
                   p={"text": "What was stolen", "x": 0.5, "y": 0.16,
                      "font": "display", "weight": 800, "size": 0.044,
                      "color": "danger"}),
                El("badge", at=0.32, enter=0.5, anim="pop",
                   p={"text": "OpenAI keys", "x": 0.5, "y": 0.38, "color": "accent",
                      "fg": "#ffffff", "size": 0.032}),
                El("badge", at=0.5, enter=0.5, anim="pop",
                   p={"text": "Anthropic keys", "x": 0.5, "y": 0.48,
                      "color": "accent", "fg": "#ffffff", "size": 0.032}),
                El("badge", at=0.68, enter=0.5, anim="pop",
                   p={"text": "Google keys", "x": 0.5, "y": 0.58, "color": "accent",
                      "fg": "#ffffff", "size": 0.032}),
            ]),

        # 4 — impact -------------------------------------------------------
        Scene(theme="animated", narration=(
            "and the damage is real. some users got hit with unauthorized "
            "charges. one over seventeen hundred dollars overnight. a few "
            "Google Cloud projects even got suspended."),
            elements=[
                El("text", at=0.02, enter=0.6, anim="slideup",
                   p={"text": "The damage", "x": 0.5, "y": 0.18, "font": "display",
                      "weight": 800, "size": 0.044}),
                El("code", at=0.3, enter=1.0, anim="fade",
                   p={"x": 0.5, "y": 0.36, "w": 0.86, "size": 0.03, "lines": [
                       ("- unauthorized charges", "panel_fg"),
                       ("- $1,700+ overnight", "accent"),
                       ("- GCP projects suspended", "panel_fg"),
                   ]}),
            ]),

        # 5 — distillation attack ------------------------------------------
        Scene(theme="whiteboard", narration=(
            "they're calling it a distillation attack. basically, free model "
            "compute, on your dime."),
            elements=[
                El("text", at=0.02, enter=0.8, anim="writeon",
                   p={"text": "\"Distillation attack\"", "x": 0.5, "y": 0.12,
                      "font": "caveat", "weight": 700, "size": 0.052,
                      "color": "accent"}),
                El("node", at=0.28, enter=0.5, anim="pop",
                   p={"label": "Your stolen key", "x": 0.3, "y": 0.42, "w": 0.42,
                      "h": 0.12, "fill": "#e0453b", "fg": "#ffffff",
                      "edge": "#e0453b", "size": 0.025}),
                El("connector", at=0.46, enter=0.6,
                   p={"x0": 0.52, "y0": 0.42, "x1": 0.6, "y1": 0.42,
                      "color": "accent", "pulse": True, "pulse_speed": 0.7}),
                El("node", at=0.52, enter=0.5, anim="pop",
                   p={"label": "free compute (your bill)", "x": 0.74, "y": 0.42,
                      "w": 0.46, "h": 0.12, "fill": "panel", "fg": "panel_fg",
                      "edge": "muted", "size": 0.023}),
            ]),

        # 6 — the nuance (whiteboard) --------------------------------------
        Scene(theme="whiteboard", narration=(
            "one important thing. this is the hosted Console. keys you set only "
            "in the local app never hit their servers, so those are fine."),
            elements=[
                El("text", at=0.02, enter=0.8, anim="writeon",
                   p={"text": "Important", "x": 0.5, "y": 0.11, "font": "caveat",
                      "weight": 700, "size": 0.056, "color": "accent"}),
                El("node", at=0.28, enter=0.5, anim="pop",
                   p={"label": "Console keys = exposed", "x": 0.5, "y": 0.38,
                      "w": 0.78, "h": 0.12, "fill": "#e0453b", "fg": "#ffffff",
                      "edge": "#e0453b", "size": 0.028}),
                El("node", at=0.55, enter=0.5, anim="pop",
                   p={"label": "local-only keys = safe", "x": 0.5, "y": 0.56,
                      "w": 0.78, "h": 0.12, "fill": "#2f8f6b", "fg": "#ffffff",
                      "edge": "#2f8f6b", "size": 0.028}),
            ]),

        # 7 — scope + action -----------------------------------------------
        Scene(theme="animated", narration=(
            "scope so far is about one point four percent of Console users. "
            "but if you're not sure, just assume you're in it."),
            elements=[
                El("text", at=0.04, enter=0.5, anim="pop",
                   p={"text": "~1.4%", "x": 0.5, "y": 0.34, "font": "display",
                      "weight": 800, "size": 0.12, "color": "accent2"}),
                El("text", at=0.26, enter=0.5, anim="fade",
                   p={"text": "of Console users affected", "x": 0.5, "y": 0.48,
                      "size": 0.03, "color": "muted", "weight": 600}),
                El("badge", at=0.62, enter=0.5, anim="pop",
                   p={"text": "not sure? assume you're in it", "x": 0.5,
                      "y": 0.6, "color": "danger", "fg": "#ffffff", "size": 0.027}),
            ]),

        # 8 — your move (whiteboard) ---------------------------------------
        Scene(theme="whiteboard", narration=(
            "so here's your move. revoke and rotate every provider key you "
            "stored in Console. then check your billing for anything weird, "
            "and set spend limits."),
            elements=[
                El("text", at=0.02, enter=0.8, anim="writeon",
                   p={"text": "Your move", "x": 0.5, "y": 0.12, "font": "caveat",
                      "weight": 700, "size": 0.056, "color": "accent"}),
                El("code", at=0.3, enter=1.0, anim="fade",
                   p={"x": 0.5, "y": 0.32, "w": 0.88, "size": 0.029, "lines": [
                       ("1. revoke + rotate Console keys", "good"),
                       ("2. check provider billing", "panel_fg"),
                       ("3. set spend limits / alerts", "panel_fg"),
                   ]}),
                El("text", at=0.82, enter=0.6, anim="writeon",
                   p={"text": "do it today", "x": 0.5, "y": 0.7, "font": "caveat",
                      "size": 0.04, "color": "ink"}),
            ]),

        # 9 — outro --------------------------------------------------------
        Scene(theme="animated", narration=(
            "quick recap. revoke, rotate, watch your bill. it's a platform "
            "breach, not your code. follow for more breakdowns."),
            elements=[
                El("text", at=0.04, enter=0.7, anim="slideup",
                   p={"text": "Revoke. Rotate. Watch your bill.", "x": 0.5,
                      "y": 0.36, "font": "display", "weight": 800, "size": 0.044,
                      "wrap": 0.92}),
                El("text", at=0.4, enter=0.5, anim="fade",
                   p={"text": "platform breach — not your code", "x": 0.5,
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
    ap.add_argument("--out", default=str(ROOT / "out" / "opencode_keytheft_short.mp4"))
    a = ap.parse_args()
    cfg = VideoConfig(scenes=scenes(), voice=a.voice, aspect=a.aspect,
                      engine=a.engine, ref_voice=a.ref_voice,
                      captions=not a.no_captions, out=Path(a.out))
    build(cfg, ROOT / "out" / "work_ockeys")


if __name__ == "__main__":
    main()
