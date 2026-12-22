"""python dev/record.py [LETTERS] : runs the stored training again (same seeds) and saves every generation's ranking
to data/replays.js. Stops with an error if any run does not match the curves and brains already stored."""
import json, sys, time
from edge import Server, ROOT
out = ROOT / "data" / "replays.js"; letters = sys.argv[1] if len(sys.argv) > 1 else "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
data = json.loads(out.read_text(encoding="ascii").split("=", 1)[1].rstrip().rstrip(";")) if out.exists() else {}
s = Server(); t = time.time(); s.open(f"dev/record.html?l={letters}&cores=2")
try:
    for _ in letters:
        kind, body = s.q.get(timeout=600); d = json.loads(body) if kind == "letter" else sys.exit(body)
        if d["bad"]: sys.exit(f"{d['name']} does not repeat its stored run: {d['bad'][:5]}")
        data[d["name"]] = d["log"]; print(f"{time.time()-t:4.0f}s {d['name']} {len(d['log'])//48} generations, matches the stored curve and brains", flush=True)
        tmp = out.with_suffix(".tmp"); tmp.write_text("self.REPLAYS=" + json.dumps(dict(sorted(data.items())), separators=(",", ":")) + ";\n", encoding="ascii", newline="\n"); tmp.replace(out)
finally: s.close()
