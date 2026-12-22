"""Rewrites the results table in README.md from data/brains.js, so the numbers can't drift from the data."""
import json, re, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
d = json.loads((R / "data/brains.js").read_text().split("=", 1)[1].rstrip().rstrip(";"))
def first(t): return f"{-t['dist']:.1f} m the wrong way" if t["dist"] < -.5 else f"crossed in {t['time']:.1f} s" if t["time"] else f"{'fell at ' if t['fell'] else ''}{abs(t['dist']):.1f} m"
rows = ["| Letter | First try (bare boards) | Finished walk (bare boards) | Exam floors crossed | Falls | Average time |", "|---|---|---|---|---|---|"]
for n, v in sorted(d.items(), key=lambda q: (-q[1]["test"]["crossed"], q[1]["test"]["time"] or 99, -q[1]["test"]["dist"])):
    t = v["test"]; rows.append(f"| {n} | {first(v['tries']['first'])} | {first(v['tries']['final'])} | {t['crossed']} of {t['of']} | {t['falls']} | {str(round(t['time'], 1)) + ' s' if t['time'] else 'never, ' + str(round(t['dist'], 1)) + ' m on average'} |")
f = R / "README.md"; s = f.read_text(encoding="utf8")
f.write_text(re.sub(r"(<!-- results -->\n).*?(\n<!-- /results -->)", lambda m: m[1] + "\n".join(rows) + m[2], s, flags=re.S), encoding="utf8", newline="\n")
c = [v["test"]["crossed"] for v in d.values()]
print(len(d), "letters; all 12:", sum(x == 12 for x in c), "| 9+:", sum(x >= 9 for x in c), "| never:", "".join(n for n, v in d.items() if not v["test"]["crossed"]), "| crossings", sum(c), "of", 12 * len(c))
print("bare boards not crossed:", "".join(n for n, v in d.items() if not v["tries"]["final"]["time"]))
