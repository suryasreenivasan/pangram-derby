"""python dev/shoot.py [LETTERS] : films a real race and letter pages in 3D into docs/ (needs ffmpeg)."""
import base64, json, subprocess, sys
from edge import Server, ROOT
s = Server(); s.open("dev/shoot.html?l=" + (sys.argv[1] if len(sys.argv) > 1 else "S"), size="1200,900", gpu=True)
try:
    while True:
        n, body = s.q.get(timeout=180); fr = json.loads(body)
        if n == "error": sys.exit(fr)
        if n == "done": break
        if n == "card": cmd = ["-i", "-", "-filter_complex", "split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=sierra2_4a", str(ROOT / "docs/card.png")]
        else: cmd = ["-framerate", "10", "-i", "-", "-filter_complex", "fps=8,split[a][b];[a]palettegen=max_colors=40:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", str(ROOT / f"docs/{n}.gif")]
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "png" if n == "card" else "mjpeg", *cmd], input=b"".join(map(base64.b64decode, fr)), check=True); print(n, len(fr), "frames", flush=True)
finally: s.close()
