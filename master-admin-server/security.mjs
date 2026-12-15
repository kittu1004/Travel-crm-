import crypto from 'node:crypto';

const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const SESSION_SECRET = process.env.MASTER_ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// Server-side in-memory session stores (strictly separated for Master Admin vs Tenant)
const adminSessions = new Map();
const tenantSessions = new Map();

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  const expectedBuf = Buffer.from(keyHex, 'hex');
  if (derivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

export function timingSafeStringEqual(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createAdminSession(admin) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const token = crypto.createHmac('sha256', SESSION_SECRET).update(rawToken).digest('hex') + '.' + rawToken.slice(0, 16);
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const session = {
    type: 'master_admin',
    token,
    csrfToken,
    adminId: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role,
    createdAt: Date.now(),
    expiresAt: Date.now() + SESSION_TTL_MS
  };
  adminSessions.set(token, session);
  return session;
}

export function createTenantSession(user) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const token = 'tn_' + crypto.createHmac('sha256', SESSION_SECRET).update(rawToken).digest('hex');
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const session = {
    type: 'tenant',
    token,
    csrfToken,
    userId: user.id,
    companyId: user.company_id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: Date.now(),
    expiresAt: Date.now() + SESSION_TTL_MS
  };
  tenantSessions.set(token, session);
  return session;
}

export function getBearerToken(req) {
  const auth = req.headers['authorization'] || '';
  if (!auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim();
}

export function authenticateAdmin(req) {
  const token = getBearerToken(req);
  if (!token) return null;
  const session = adminSessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    adminSessions.delete(token);
    return null;
  }
  return session;
}

export function authenticateTenant(req) {
  const token = getBearerToken(req);
  if (!token) return null;
  const session = tenantSessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    tenantSessions.delete(token);
    return null;
  }
  return session;
}

export function revokeAdminSession(token) {
  if (token) adminSessions.delete(token);
}

export function verifyCsrf(req, session) {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const headerToken = req.headers['x-csrf-token'] || '';
  const requestedWith = req.headers['x-requested-with'] || '';
  if (!session || !headerToken || requestedWith !== 'XMLHttpRequest') return false;
  return timingSafeStringEqual(headerToken, session.csrfToken);
}

export const ROLE_PERMISSIONS = {
  super_admin: ['*'],
  operations_admin: ['dashboard', 'companies', 'storage', 'subscriptions', 'users', 'reports', 'notifications', 'tickets'],
  billing_admin: ['dashboard', 'storage', 'subscriptions', 'plans', 'payments', 'reports', 'notifications'],
  support_admin: ['dashboard', 'companies:read', 'storage', 'users:read', 'notifications', 'tickets']
};

export function hasRolePermission(role, permission) {
  const perms = ROLE_PERMISSIONS[role] || [];
  if (perms.includes('*')) return true;
  return perms.includes(permission);
}

export function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.trim().length <= 150;
}

export function isValidPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export function sanitizeStr(val, maxLen = 250) {
  return String(val ?? '').trim().slice(0, maxLen);
}

export function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim().slice(0, 64);
  return String(req.socket?.remoteAddress || '127.0.0.1').slice(0, 64);
}

export function writeAuditLog(db, { actorType, actorId, actorEmail, companyId = null, action, resourceType, resourceId = '', details = '', ip = '' }) {
  db.prepare(`
    INSERT INTO audit_logs (actor_type, actor_id, actor_email, company_id, action, resource_type, resource_id, details, ip_address, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
  `).run(
    actorType,
    String(actorId ?? ''),
    sanitizeStr(actorEmail, 150),
    companyId ? Number(companyId) : null,
    sanitizeStr(action, 100),
    sanitizeStr(resourceType, 80),
    sanitizeStr(resourceId, 80),
    sanitizeStr(details, 500),
    sanitizeStr(ip, 64)
  );
}

export function writeLoginHistory(db, { actorType, actorId = null, email, status, failureReason = '', ip = '', userAgent = '' }) {
  db.prepare(`
    INSERT INTO login_history (actor_type, actor_id, email, status, failure_reason, ip_address, user_agent, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
  `).run(
    actorType,
    actorId ? Number(actorId) : null,
    sanitizeStr(email, 150),
    sanitizeStr(status, 30),
    sanitizeStr(failureReason, 200),
    sanitizeStr(ip, 64),
    sanitizeStr(userAgent, 220)
  );
}
