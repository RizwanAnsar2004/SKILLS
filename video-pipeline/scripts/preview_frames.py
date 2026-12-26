"""Render one still frame per scene (no TTS) to eyeball the visuals fast."""
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from pipeline.scene import Layout, paint_scene          # noqa: E402
from scripts.php_security_short import scenes           # noqa: E402

ASPECT = {"9:16": (1080, 1920), "16:9": (1920, 1080)}


def main():
    aspect = sys.argv[1] if len(sys.argv) > 1 else "9:16"
    frac = float(sys.argv[2]) if len(sys.argv) > 2 else 0.95   # progress in scene
    w, h = ASPECT[aspect]
    L = Layout(w, h)
    outdir = ROOT / "out" / "preview"
    outdir.mkdir(parents=True, exist_ok=True)
    for i, sc in enumerate(scenes()):
        dur = 5.0
        img = Image.new("RGBA", (w, h))
        paint_scene(img, sc, frac * dur, dur, L)
        p = outdir / f"scene{i+1}_{aspect.replace(':','x')}.png"
        img.convert("RGB").save(p)
        print("wrote", p)


if __name__ == "__main__":
    main()
