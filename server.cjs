// Tiny no-cache static server for local verification (dev only).
// Also stores matches recorded by js/matchLog.js: POST /__matchlog/<id> appends a gzip member
// to logs/matches/<id>.jsonl.gz (read them with `node tests/matchlog.mjs <id>`).
// POST /__code (asked by each page as it loads): keeps a copy of the js/ it is served, by content
// hash, in logs/code/<hash>.json.gz, so a recorded match can be replayed on the very code it ran
// (`node tests/replay.mjs <id>`).
// Port: PORT env var, default 8765.
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { execSync } = require('child_process');
const crypto = require('crypto');

const root = process.cwd();
const port = Number(process.env.PORT) || 8765;
const logDir = path.join(root, 'logs', 'matches');
const KEEP_LOGS = 40;
const codeDir = path.join(root, 'logs', 'code');
const KEEP_CODE = 40;
const git = (cmd) => { try { return execSync(`git ${cmd}`, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { return null; } };

function pruneLogs() {
  const files = fs.readdirSync(logDir).filter((f) => f.endsWith('.jsonl.gz'))
    .map((f) => ({ f, t: fs.statSync(path.join(logDir, f)).mtimeMs })).sort((a, b) => b.t - a.t);
  for (const { f } of files.slice(KEEP_LOGS)) fs.unlinkSync(path.join(logDir, f));
}

/** The js/ tree's files (path relative to the root, '/'-separated) and their hash. */
function codeTree() {
  const files = {};
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else if (e.name.endsWith('.js')) files[path.relative(root, f).split(path.sep).join('/')] = fs.readFileSync(f, 'utf8');
    }
  };
  walk(path.join(root, 'js'));
  const h = crypto.createHash('sha1');
  for (const k of Object.keys(files).sort()) h.update(k).update('\0').update(files[k]).update('\0');
  return { hash: h.digest('hex').slice(0, 16), files };
}

function saveCode(res) {
  const { hash, files } = codeTree();
  fs.mkdirSync(codeDir, { recursive: true });
  const file = path.join(codeDir, `${hash}.json.gz`);
  if (fs.existsSync(file)) {
    const now = new Date();
    fs.utimesSync(file, now, now); // in use again: the newest are kept
  } else {
    fs.writeFileSync(file, zlib.gzipSync(JSON.stringify({ hash, files })));
    const old = fs.readdirSync(codeDir).filter((f) => f.endsWith('.json.gz'))
      .map((f) => ({ f, t: fs.statSync(path.join(codeDir, f)).mtimeMs })).sort((a, b) => b.t - a.t);
    for (const { f } of old.slice(KEEP_CODE)) fs.unlinkSync(path.join(codeDir, f));
  }
  const body = JSON.stringify({ hash, branch: git('rev-parse --abbrev-ref HEAD'), commit: git('rev-parse --short HEAD'),
    dirty: (git('status --porcelain --untracked-files=no') || '').split('\n').filter(Boolean), port });
  res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(body);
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
      // the code on disk now (the page may have loaded an older one: its `code` line says)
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
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg',
  '.json': 'application/json',
  '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8',
};

http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (req.method === 'POST' && p.startsWith('/__matchlog/')) { saveMatchLog(req, res, p.slice(12)); return; }
  if (req.method === 'POST' && p === '/__code') { saveCode(res); return; }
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