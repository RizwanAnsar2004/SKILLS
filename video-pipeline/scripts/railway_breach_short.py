"""Technical short: Railway platform breach (October 2026) — environment variables.

Defensive/actionable explainer on the Railway secrets breach — what happened, what's at
risk, and what customers must do (rotate every secret). This is a vendor breach, NOT a
code CVE. Factual/measured framing; no exploitation detail.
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
            "ok real quick. if you deploy anything on Railway, go rotate your "
            "secrets right now. seriously, this one's important."),
            elements=[
                El("badge", at=0.02, enter=0.5, anim="pop",
                   p={"text": "RAILWAY · OCT 2026", "x": 0.5, "y": 0.24,
                      "color": "accent2", "fg": "#0e1420", "size": 0.024}),
                El("text", at=0.14, enter=0.5, anim="pop",
                   p={"text": "Rotate", "x": 0.5, "y": 0.38, "font": "display",
                      "weight": 800, "size": 0.11, "color": "ink"}),
                El("text", at=0.42, enter=0.5, anim="slideup",
                   p={"text": "every secret. now.", "x": 0.5, "y": 0.52,
                      "font": "display", "weight": 800, "size": 0.052,
                      "color": "danger", "wrap": 0.9}),
                El("badge", at=0.72, enter=0.4, anim="pop",
                   p={"text": "if you use Railway", "x": 0.5, "y": 0.64,
                      "color": "danger", "fg": "#ffffff", "size": 0.03}),
            ]),

        # 2 — what happened ------------------------------------------------
        Scene(theme="animated", narration=(
            "so Railway disclosed a breach. someone got into the internal "
            "systems that store your environment variables."),
            elements=[
                El("text", at=0.02, enter=0.5, anim="slideup",
                   p={"text": "What happened", "x": 0.5, "y": 0.16,
                      "font": "display", "weight": 800, "size": 0.044}),
                El("node", at=0.3, enter=0.6, anim="pop",
                   p={"label": "Internal env-var store", "x": 0.5, "y": 0.42,
                      "w": 0.72, "h": 0.13, "size": 0.03, "fg": "panel_fg"}),
                El("badge", at=0.62, enter=0.5, anim="pop",
                   p={"text": "accessed by an attacker", "x": 0.5, "y": 0.62,
                      "color": "danger", "fg": "#ffffff", "size": 0.028}),
            ]),

        # 3 — what leaked --------------------------------------------------
        Scene(theme="animated", narration=(
            "and yeah, those hold the good stuff. API keys, database "
            "passwords, registry tokens. some of them were even decrypted."),
            elements=[
                El("text", at=0.02, enter=0.5, anim="slideup",
                   p={"text": "What's at risk", "x": 0.5, "y": 0.16,
                      "font": "display", "weight": 800, "size": 0.044,
                      "color": "danger"}),
                El("badge", at=0.3, enter=0.5, anim="pop",
                   p={"text": "API keys", "x": 0.5, "y": 0.36, "color": "accent",
                      "fg": "#ffffff", "size": 0.032}),
                El("badge", at=0.48, enter=0.5, anim="pop",
                   p={"text": "Database credentials", "x": 0.5, "y": 0.46,
                      "color": "accent", "fg": "#ffffff", "size": 0.032}),
                El("badge", at=0.66, enter=0.5, anim="pop",
                   p={"text": "Registry tokens", "x": 0.5, "y": 0.56,
                      "color": "accent", "fg": "#ffffff", "size": 0.032}),
                El("text", at=0.82, enter=0.5, anim="fade",
                   p={"text": "some decrypted", "x": 0.5, "y": 0.66,
                      "size": 0.03, "color": "muted", "weight": 600}),
            ]),

        # 4 — scope --------------------------------------------------------
        Scene(theme="animated", narration=(
            "scope so far. up to around one point eight five percent of "
            "workspaces, roughly a hundred thousand, may be affected. accounts "
            "themselves weren't touched. but the investigation's still going."),
            elements=[
                El("text", at=0.04, enter=0.5, anim="pop",
                   p={"text": "~1.85%", "x": 0.5, "y": 0.32, "font": "display",
                      "weight": 800, "size": 0.12, "color": "accent2"}),
                El("text", at=0.24, enter=0.5, anim="fade",
                   p={"text": "of workspaces (~100k) may be affected", "x": 0.5,
                      "y": 0.46, "size": 0.03, "color": "muted", "weight": 600,
                      "wrap": 0.9}),
                El("badge", at=0.6, enter=0.5, anim="pop",
                   p={"text": "accounts not accessed", "x": 0.5, "y": 0.6,
                      "color": "good", "fg": "#0e1420", "size": 0.028}),
                El("text", at=0.78, enter=0.5, anim="fade",
                   p={"text": "investigation ongoing", "x": 0.5, "y": 0.68,
                      "size": 0.026, "color": "muted", "weight": 600}),
            ]),

        # 5 — why it matters (whiteboard) ----------------------------------
        Scene(theme="whiteboard", narration=(
            "here's why it matters. those secrets unlock your databases and "
            "your third-party accounts. reports say attackers were even after "
            "AI provider keys."),
            elements=[
                El("text", at=0.02, enter=0.8, anim="writeon",
                   p={"text": "Why it matters", "x": 0.5, "y": 0.11,
                      "font": "caveat", "weight": 700, "size": 0.056,
                      "color": "accent"}),
                El("node", at=0.24, enter=0.5, anim="pop",
                   p={"label": "Leaked secret", "x": 0.3, "y": 0.4, "w": 0.42,
                      "h": 0.12, "fill": "#e0453b", "fg": "#ffffff",
                      "edge": "#e0453b", "size": 0.026}),
                El("connector", at=0.45, enter=0.6,
                   p={"x0": 0.52, "y0": 0.4, "x1": 0.6, "y1": 0.4,
                      "color": "accent", "pulse": True, "pulse_speed": 0.7}),
                El("node", at=0.5, enter=0.5, anim="pop",
                   p={"label": "DBs + APIs + AI keys", "x": 0.74, "y": 0.4,
                      "w": 0.46, "h": 0.12, "fill": "panel", "fg": "panel_fg",
                      "edge": "muted", "size": 0.024}),
                El("text", at=0.72, enter=0.7, anim="writeon",
                   p={"text": "one key = your whole stack", "x": 0.5, "y": 0.6,
                      "font": "caveat", "size": 0.04, "color": "muted"}),
            ]),

        # 6 — Railway's response -------------------------------------------
        Scene(theme="animated", narration=(
            "Railway's response was aggressive. they paused every deployment, "
            "and invalidated all API tokens and sessions. that broke some "
            "running containers, ngl."),
            elements=[
                El("text", at=0.02, enter=0.6, anim="slideup",
                   p={"text": "Railway's response", "x": 0.5, "y": 0.18,
                      "font": "display", "weight": 800, "size": 0.044}),
                El("code", at=0.3, enter=1.0, anim="fade",
                   p={"x": 0.5, "y": 0.34, "w": 0.86, "size": 0.029, "lines": [
                       ("- paused ALL deployments", "panel_fg"),
                       ("- invalidated API tokens", "panel_fg"),
                       ("- killed OAuth sessions", "panel_fg"),
                       ("# some containers broke", "muted"),
                   ]}),
            ]),

        # 7 — what you do --------------------------------------------------
        Scene(theme="animated", narration=(
            "so what do you do? rotate every single secret you've stored in "
            "Railway. all of it. assume it's exposed."),
            elements=[
                El("text", at=0.04, enter=0.6, anim="slideup",
                   p={"text": "Your move", "x": 0.5, "y": 0.2, "font": "display",
                      "weight": 800, "size": 0.044, "color": "good"}),
                El("text", at=0.3, enter=0.5, anim="pop",
                   p={"text": "Rotate everything", "x": 0.5, "y": 0.42,
                      "font": "display", "weight": 800, "size": 0.06,
                      "color": "ink", "wrap": 0.9}),
                El("badge", at=0.64, enter=0.5, anim="pop",
                   p={"text": "assume it's exposed", "x": 0.5, "y": 0.58,
                      "color": "danger", "fg": "#ffffff", "size": 0.03}),
            ]),

        # 8 — then (whiteboard) --------------------------------------------
        Scene(theme="whiteboard", narration=(
            "then redeploy with the new secrets, and check your logs for "
            "anything sketchy. set up alerts if you haven't."),
            elements=[
                El("text", at=0.02, enter=0.8, anim="writeon",
                   p={"text": "Then", "x": 0.5, "y": 0.12, "font": "caveat",
                      "weight": 700, "size": 0.056, "color": "accent"}),
                El("code", at=0.3, enter=1.0, anim="fade",
                   p={"x": 0.5, "y": 0.32, "w": 0.86, "size": 0.03, "lines": [
                       ("1. redeploy w/ new secrets", "panel_fg"),
                       ("2. check logs for misuse", "panel_fg"),
                       ("3. turn on alerts", "good"),
                   ]}),
                El("text", at=0.8, enter=0.6, anim="writeon",
                   p={"text": "don't wait on the email", "x": 0.5, "y": 0.68,
                      "font": "caveat", "size": 0.038, "color": "ink"}),
            ]),

        # 9 — outro --------------------------------------------------------
        Scene(theme="animated", narration=(
            "quick thing. this isn't a bug in your code. it's a platform "
            "breach. rotate, redeploy, monitor. follow for more breakdowns."),
            elements=[
                El("text", at=0.04, enter=0.7, anim="slideup",
                   p={"text": "Rotate. Redeploy. Monitor.", "x": 0.5, "y": 0.36,
                      "font": "display", "weight": 800, "size": 0.05, "wrap": 0.92}),
                El("text", at=0.4, enter=0.5, anim="fade",
                   p={"text": "not your bug — a platform breach", "x": 0.5,
                      "y": 0.5, "size": 0.028, "color": "muted", "weight": 600}),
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
    ap.add_argument("--out", default=str(ROOT / "out" / "railway_breach_short.mp4"))
    a = ap.parse_args()
    cfg = VideoConfig(scenes=scenes(), voice=a.voice, aspect=a.aspect,
                      engine=a.engine, ref_voice=a.ref_voice,
                      captions=not a.no_captions, out=Path(a.out))
    build(cfg, ROOT / "out" / "work_railway")


if __name__ == "__main__":
    main()
