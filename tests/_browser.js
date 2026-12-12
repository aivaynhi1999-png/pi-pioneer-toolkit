'use strict';
// Shared helper: serve dist/ on a random local port and dump the DOM with headless Chrome (real browser, real JS).
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const CHROME = process.env.CHROME_BIN || 'google-chrome';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain' };
function serve(root) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let f = path.join(root, p); if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
      if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end('nf'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
    }).listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}
function dump(url, budgetMs) { // async on purpose: the in-process static server must keep serving while Chrome runs
  return new Promise((resolve, reject) => {
    cp.execFile(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--virtual-time-budget=' + (budgetMs || 5000), '--dump-dom', url],
      { encoding: 'utf8', timeout: 60000, maxBuffer: 20 * 1024 * 1024 }, (e, out) => (e ? reject(e) : resolve(out)));
  });
}
function raw(dom, id) { const m = new RegExp('id="' + id + '"[^>]*?data-raw="([^"]*)"').exec(dom) || new RegExp('data-raw="([^"]*)"[^>]*?id="' + id + '"').exec(dom); return m ? m[1] : null; }
function text(dom, id) { const m = new RegExp('id="' + id + '"[^>]*>([^<]*)<').exec(dom); return m ? m[1] : null; }
module.exports = { serve, dump, raw, text };
