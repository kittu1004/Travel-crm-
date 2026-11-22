import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { initDatabase } from './db.mjs';
import { handleApiRequest } from './routes.mjs';

const PORT = Number(process.env.MASTER_ADMIN_PORT || 3000);
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

initDatabase();

function serveStaticFile(req, res, urlObj) {
  let reqPath = decodeURIComponent(urlObj.pathname || '/');
  if (reqPath === '/master-admin') {
    res.writeHead(302, { Location: '/master-admin/' });
    res.end();
    return;
  }
  if (reqPath === '/travel-crm-website') {
    res.writeHead(302, { Location: '/travel-crm-website/' });
    res.end();
    return;
  }
  if (reqPath === '/') {
    reqPath = '/master-admin/index.html';
  } else if (reqPath.endsWith('/')) {
    reqPath = reqPath + 'index.html';
  }

  const relativePath = reqPath.replace(/^\/+/, '');
  const resolvedPath = path.resolve(PUBLIC_DIR, relativePath);

  // Strict path traversal confinement check
  if (!resolvedPath.startsWith(PUBLIC_DIR + path.sep) && resolvedPath !== PUBLIC_DIR) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(resolvedPath) || fs.statSync(resolvedPath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const ext = path.extname(resolvedPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  });
  fs.createReadStream(resolvedPath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    if (urlObj.pathname.startsWith('/api/')) {
      // Same-origin / explicit host verification on state-changing API calls (no wildcard CORS)
      const origin = req.headers.origin;
      const host = req.headers['x-forwarded-host'] || req.headers.host || '';
      if (origin && host) {
        try {
          const originHost = new URL(origin).host;
          if (originHost === host) {
            res.setHeader('Access-Control-Allow-Origin', origin);
            res.setHeader('Vary', 'Origin');
            res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-CSRF-Token, X-Requested-With');
            res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
          }
        } catch (_) {}
      }
      if ((req.method || 'GET').toUpperCase() === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }
      await handleApiRequest(req, res, urlObj);
      return;
    }

    serveStaticFile(req, res, urlObj);
  } catch (err) {
    console.error('Server error:', err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Internal server error.' }));
    }
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Travel CRM SaaS Server running on http://0.0.0.0:${PORT}`);
});
