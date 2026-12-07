const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = __dirname;
const DATA_FILE = path.join(ROOT_DIR, 'portal-data.json');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const sseClients = new Set();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.pdf': 'application/pdf',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.obj': 'text/plain; charset=utf-8',
  '.stl': 'model/stl'
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Gurukulam-Server': '1'
  });
  res.end(body);
}

function broadcastUpdate(updatedAt) {
  const payload = `data: ${JSON.stringify({ type: 'portal-update', updatedAt })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch (err) {
      sseClients.delete(client);
    }
  }
}

function serveStaticFile(req, res, filePath) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
      if (isNaN(start) || isNaN(end) || start > end || end >= stat.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': contentType
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Length': stat.size,
      'Accept-Ranges': 'bytes',
      'Content-Type': contentType,
      'Cache-Control': ext === '.json' ? 'no-store' : 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(parsedUrl.pathname);

  if (pathname === '/api/events' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Gurukulam-Server': '1'
    });
    res.write(': connected\n\n');
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return;
  }

  if (pathname === '/api/portal-data' && req.method === 'GET') {
    fs.readFile(DATA_FILE, 'utf8', (err, raw) => {
      if (err) {
        sendJson(res, 200, { server: true, updatedAt: 0 });
        return;
      }
      try {
        const data = JSON.parse(raw);
        sendJson(res, 200, { server: true, data });
      } catch (parseErr) {
        sendJson(res, 200, { server: true, updatedAt: 0 });
      }
    });
    return;
  }

  if (pathname === '/api/portal-data' && req.method === 'POST') {
    const chunks = [];
    let size = 0;
    const MAX_JSON_BYTES = 25 * 1024 * 1024;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_JSON_BYTES) {
        res.writeHead(413);
        res.end('Payload too large');
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const body = Buffer.concat(chunks).toString('utf8');
        const parsed = JSON.parse(body);
        if (!parsed || !Array.isArray(parsed.classes)) {
          sendJson(res, 400, { ok: false, error: 'Invalid portal data payload' });
          return;
        }
        const tmpFile = DATA_FILE + '.tmp';
        fs.writeFileSync(tmpFile, JSON.stringify(parsed, null, 2), 'utf8');
        fs.renameSync(tmpFile, DATA_FILE);
        broadcastUpdate(parsed.updatedAt || Date.now());
        sendJson(res, 200, { ok: true, updatedAt: parsed.updatedAt || Date.now() });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
    });
    return;
  }

  if (pathname === '/api/upload' && req.method === 'POST') {
    const rawHeaderName = req.headers['x-filename'] || 'upload.bin';
    let originalName = 'upload.bin';
    try {
      originalName = path.basename(decodeURIComponent(String(rawHeaderName)));
    } catch (e) {}
    const safeName = `${Date.now()}-${originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const destPath = path.join(UPLOADS_DIR, safeName);

    const writeStream = fs.createWriteStream(destPath);
    req.pipe(writeStream);
    writeStream.on('finish', () => {
      sendJson(res, 200, { ok: true, url: `/uploads/${safeName}` });
    });
    writeStream.on('error', (err) => {
      sendJson(res, 500, { ok: false, error: err.message });
    });
    return;
  }

  // Prevent path traversal for static file serving
  const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const resolved = path.resolve(ROOT_DIR, relPath);
  if (!resolved.startsWith(path.resolve(ROOT_DIR))) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  serveStaticFile(req, res, resolved);
});

server.listen(PORT, () => {
  console.log(`New GURUKULAM Portal running at http://localhost:${PORT}`);
});
