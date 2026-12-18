// Tiny no-cache static server for local verification (dev only).
// Also stores matches recorded by js/matchLog.js: POST /__matchlog/<id> appends a gzip member
// to logs/matches/<id>.jsonl.gz (read them with `node tests/matchlog.mjs <id>`).
// Port: PORT env var, default 8765.
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { execSync } = require('child_process');

const root = process.cwd();
const port = Number(process.env.PORT) || 8765;
const logDir = path.join(root, 'logs', 'matches');
const KEEP_LOGS = 40;
const git = (cmd) => { try { return execSync(`git ${cmd}`, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { return null; } };

function pruneLogs() {
  const files = fs.readdirSync(logDir).filter((f) => f.endsWith('.jsonl.gz'))
    .map((f) => ({ f, t: fs.statSync(path.join(logDir, f)).mtimeMs })).sort((a, b) => b.t - a.t);
  for (const { f } of files.slice(KEEP_LOGS)) fs.unlinkSync(path.join(logDir, f));
}

function saveMatchLog(req, res, id) {
  if (!/^[\w.-]{1,80}$/.test(id)) { res.writeHead(400); res.end(); return; }
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    fs.mkdirSync(logDir, { recursive: true });
    const file = path.join(logDir, `${id}.jsonl.gz`);
    let text = Buffer.concat(chunks).toString('utf8');
    if (!fs.existsSync(file)) {
      // the server knows what code is being played: branch, commit, uncommitted changes
      text = JSON.stringify({ kind: 'server', branch: git('rev-parse --abbrev-ref HEAD'), commit: git('rev-parse --short HEAD'),
        dirty: (git('status --porcelain --untracked-files=no') || '').split('\n').filter(Boolean), port, root }) + '\n' + text;
      pruneLogs();
    }
    fs.appendFileSync(file, zlib.gzipSync(text));
    res.writeHead(204, { 'Cache-Control': 'no-store' });
    res.end();
  });
}
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
};

http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (req.method === 'POST' && p.startsWith('/__matchlog/')) { saveMatchLog(req, res, p.slice(12)); return; }
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(root, p));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
    res.end('not found');
    return;
  }
  res.writeHead(200, {
    'Content-Type': mime[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`serving on ${port}`));