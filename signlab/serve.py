"""Local read-only test UI. No RPC proxy, form or log endpoints."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys, webbrowser
base = Path(__file__).resolve().parents[1] / 'public'
files = {"/":("index.html","text/html"),"/index.html":("index.html","text/html"),
         "/app.css":("app.css","text/css"),"/cases.js":("cases.js","text/javascript"),
         "/wallets.js":("wallets.js","text/javascript"),"/app.js":("app.js","text/javascript"),"/icons.svg":("icons.svg","image/svg+xml")}
class Local(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass
    def do_GET(self):
        if self.headers.get('Host') not in ('localhost:7712','127.0.0.1:7712'):
            return self.send_error(403)
        if self.path not in files:
            return self.send_error(404)
        file, mime = files[self.path]
        data = (base/file).read_bytes()
        self.send_response(200)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        self.end_headers()
        self.wfile.write(data)
if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1',7712), Local)
    print('SignLab   http://127.0.0.1:7712   Ctrl+C to stop', flush=True)
    if '--open' in sys.argv:
        webbrowser.open('http://127.0.0.1:7712/#binance')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
