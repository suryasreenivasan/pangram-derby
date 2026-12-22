"""Run the site locally: python serve.py, then open http://127.0.0.1:8852"""
import sys, time; sys.path.insert(0, "dev")
from edge import Server
s = Server(int(sys.argv[1]) if len(sys.argv) > 1 else 8852); print(f"http://127.0.0.1:{s.port}", flush=True)
try:
    while True: time.sleep(1)
except KeyboardInterrupt: pass
