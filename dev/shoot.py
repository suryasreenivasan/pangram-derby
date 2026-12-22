"""python dev/shoot.py [LETTERS] : films a real race and letter pages into docs/ (needs ffmpeg)."""
import base64, json, subprocess, sys
from edge import Server, ROOT
s = Server(); s.open("dev/shoot.html?l=" + (sys.argv[1] if len(sys.argv) > 1 else "S"))
try:
    while True:
        n, body = s.q.get(timeout=180); fr = json.loads(body)
        if n == "error": sys.exit(fr)
        if n == "done": break
        if n == "card": cmd = ["-i", "-", str(ROOT / "docs/card.png")]
        else: cmd = ["-framerate", "10", "-i", "-", "-filter_complex", "split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", str(ROOT / f"docs/{n}.gif")]
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", *cmd], input=b"".join(map(base64.b64decode, fr)), check=True); print(n, len(fr), "frames", flush=True)
finally: s.close()
