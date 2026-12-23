"""python dev/test.py [-v] : runs every check in headless Edge/Chrome, two pages at a time (two or three minutes).
   python dev/test.py replays1 gfx : only those groups."""
import json, sys, time
from edge import Server
groups = [a for a in sys.argv[1:] if a[0] != "-"] or ["data", "replays1", "replays2", "loading", "race", "exploits", "training", "gfx", "energy", "seeds"]
s = Server(); t = time.time(); bad = n = 0
try:
    todo = list(groups); running = 0
    while todo or running:
        while todo and running < 2: g = todo.pop(0); s.open("dev/tests.html?g=" + g, gpu=g == "gfx"); running += 1
        g, body = s.q.get(timeout=240); running -= 1; r = json.loads(body); fails = [x for x in r if not x[0]]; n += len(r); bad += len(fails)
        print(f"{g:9} {len(r) - len(fails)}/{len(r)}  {time.time() - t:.0f}s", flush=True)
        for x in (r if "-v" in sys.argv else fails): print("   ", "ok  " if x[0] else "FAIL", x[1], x[2])
finally: s.close()
print("ALL PASS" if not bad else f"{bad} FAILED", n, "checks"); sys.exit(bool(bad))
