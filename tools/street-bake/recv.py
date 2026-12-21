"""Reçoit le précalcul de la rue envoyé par bake.js (navigateur) et l'écrit dans le dossier donné :
   POST /frame/<n> -> frames/f00000.jpg ; POST /depth -> street-depth.png ; POST /still -> street-still.jpg ; POST /meta -> meta.json"""
import os
import re
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer

OUT = sys.argv[1]
os.makedirs(os.path.join(OUT, "frames"), exist_ok=True)


class H(BaseHTTPRequestHandler):
    def _end(self, code):
        self.send_response(code)
        self.send_header("Access-Control-Allow-Origin", "http://localhost:5173")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_OPTIONS(self):
        self._end(204)

    def do_POST(self):
        data = self.rfile.read(int(self.headers.get("Content-Length", "0")))
        m = re.fullmatch(r"/frame/(\d{1,5})", self.path)
        if m:
            name = os.path.join("frames", f"f{int(m.group(1)):05d}.jpg")
        elif self.path == "/depth":
            name = "street-depth.png"
        elif self.path == "/still":
            name = "street-still.jpg"
        elif self.path == "/meta":
            name = "meta.json"
        else:
            return self._end(404)
        with open(os.path.join(OUT, name), "wb") as f:
            f.write(data)
        self._end(200)

    def log_message(self, *a):
        pass


HTTPServer(("127.0.0.1", 8765), H).serve_forever()
