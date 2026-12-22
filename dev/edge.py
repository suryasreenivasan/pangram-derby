"""Serve the repo, open a page in headless Edge/Chrome, and collect whatever it POSTs to /post/<name>. No dependencies."""
import http.server, os, pathlib, shutil, subprocess, tempfile, threading, queue, time
ROOT = pathlib.Path(__file__).resolve().parent.parent
BROWSERS = [r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe", r"C:\Program Files\Google\Chrome\Application\chrome.exe",
            "google-chrome", "chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]

class Server:
    def __init__(self, port=0):
        self.q = q = queue.Queue()
        class H(http.server.SimpleHTTPRequestHandler):
            protocol_version = "HTTP/1.1"
            def __init__(s, *a, **k): super().__init__(*a, directory=str(ROOT), **k)
            def log_message(s, *a): pass
            def end_headers(s): s.send_header("Cache-Control", "no-store"); super().end_headers()
            def do_POST(s):
                body = s.rfile.read(int(s.headers["Content-Length"])).decode()
                s.send_response(204); s.send_header("Content-Length", "0"); s.end_headers()
                q.put((s.path.rsplit("/", 1)[1], body))
        class T(http.server.ThreadingHTTPServer):
            request_queue_size = 128  # the default of 5 refuses connections when several pages load at once
            def handle_error(s, *a): pass  # browsers drop idle connections when they close
        self.http = T(("127.0.0.1", port), H)
        self.port = self.http.server_address[1]
        threading.Thread(target=self.http.serve_forever, daemon=True).start()
        self.procs = []
    def open(self, page, size="1280,900", gpu=False):
        exe = next(b for b in BROWSERS if os.path.exists(b) or shutil.which(b))
        d = tempfile.mkdtemp(prefix="pangram")
        p = subprocess.Popen([exe, "--headless=new", "--enable-unsafe-swiftshader" if gpu else "--disable-gpu", "--no-first-run", "--mute-audio", "--disable-extensions", "--disable-component-update", "--disk-cache-size=1000000", "--disable-background-timer-throttling",
            "--disable-renderer-backgrounding", f"--window-size={size}", f"--user-data-dir={d}", f"http://127.0.0.1:{self.port}/{page}"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.procs.append((p, d))
    def close(self):
        # Edge relaunches itself under a new PID, so find it by the profile folders that only we use (one search for all of them).
        if os.name != "nt":
            for p, _ in self.procs: p.kill()
        elif self.procs: subprocess.run(["powershell", "-NoProfile", "-Command", "Get-CimInstance Win32_Process -Filter \"Name='msedge.exe' or Name='chrome.exe'\" | "
            f"Where-Object {{ $_.CommandLine -match '{'|'.join(os.path.basename(d) for _, d in self.procs)}' }} | ForEach-Object {{ Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }}"], capture_output=True)
        for _, d in self.procs:
            for _ in range(20):
                shutil.rmtree(d, ignore_errors=True)
                if not os.path.exists(d): break
                time.sleep(.25)
        self.http.shutdown()

if __name__ == "__main__":
    import sys
    s = Server(); s.open(sys.argv[1])
    try: print(s.q.get(timeout=float(sys.argv[2]) if len(sys.argv) > 2 else 90)[1])
    finally: s.close()
