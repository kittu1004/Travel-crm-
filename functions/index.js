import { onRequest } from 'firebase-functions/v2/https';

if (!process.env.MASTER_ADMIN_DB_PATH) {
  process.env.MASTER_ADMIN_DB_PATH = '/tmp/travel_crm_saas.sqlite';
}

let initialized = false;
let apiHandler = null;

async function ensureReady() {
  if (!initialized) {
    const [{ initDatabase }, { handleApiRequest }] = await Promise.all([
      import('./server/db.mjs'),
      import('./server/routes.mjs')
    ]);
    initDatabase();
    apiHandler = handleApiRequest;
    initialized = true;
  }
}

export const api = onRequest(
  {
    region: 'asia-east1',
    memory: '512MiB',
    maxInstances: 10
  },
  async (req, res) => {
    try {
      await ensureReady();

      const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
      const rawUrl = req.originalUrl || req.url || '/';
      const normalizedPath = rawUrl.startsWith('/api/') ? rawUrl : `/api${rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`}`;
      const urlObj = new URL(normalizedPath, `https://${host}`);

      // Same-origin host check (strict: never wildcard CORS)
      const origin = req.headers.origin;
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
        res.status(204).end();
        return;
      }

      await apiHandler(req, res, urlObj);
    } catch (err) {
      console.error('Firebase Function API error:', err);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Internal server error.' }));
      }
    }
  }
);
