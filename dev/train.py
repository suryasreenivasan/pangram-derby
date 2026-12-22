"""Train letters offline:  python dev/train.py [LETTERS] [--gens 150] [--seeds 1,2,3] [--cores 2] [--keep-better]
Same seeds in, same brains out. Writes data/brains.js after every letter, so it can be stopped at any time."""
import argparse, json, pathlib, sys, time
from edge import Server, ROOT
p = argparse.ArgumentParser(); p.add_argument("letters", nargs="?", default="ABCDEFGHIJKLMNOPQRSTUVWXYZ")
p.add_argument("--gens", type=int, default=150); p.add_argument("--seeds", default="1"); p.add_argument("--cores", type=int, default=2)
p.add_argument("--keep-better", action="store_true", help="only replace a stored brain if the new one does better on the validation floors"); a = p.parse_args()
out = ROOT / "data" / "brains.js"
data = json.loads(out.read_text().split("=", 1)[1].rstrip().rstrip(";")) if out.exists() and out.stat().st_size else {}
s = Server(); t = time.time(); s.open(f"dev/train.html?l={a.letters}&gens={a.gens}&seeds={a.seeds}&cores={a.cores}")
try:
    for i in range(len(a.letters)):
        kind, body = s.q.get(timeout=1800)
        if kind == "error": sys.exit(body)
        d = json.loads(body); n = d["name"]
        if not (a.keep_better and n in data and data[n]['valid'] >= d['valid']): data[n] = d
        tmp = out.with_suffix(".tmp"); tmp.write_text("self.BRAINS=" + json.dumps(dict(sorted(data.items())), separators=(",", ":")) + ";\n"); tmp.replace(out)
        print(f"{time.time()-t:5.0f}s {n} seed {d['seed']} gen {d['gen']} test {d['test']} tries {[ (k, v['dist'], v['time'], v['fell']) for k, v in d['tries'].items()]}", flush=True)
finally: s.close()
