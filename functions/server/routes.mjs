import { db, getEnvMasterAdminConfig } from './db.mjs';
import {
  authenticateAdmin,
  authenticateTenant,
  createAdminSession,
  createTenantSession,
  getBearerToken,
  getClientIp,
  hasRolePermission,
  hashPassword,
  isValidEmail,
  isValidPhone,
  revokeAdminSession,
  sanitizeStr,
  timingSafeStringEqual,
  verifyCsrf,
  verifyPassword,
  writeAuditLog,
  writeLoginHistory
} from './security.mjs';
import {
  getCompanyStorageDetail,
  getPlatformStorageOverview,
  getStorageUsageReport,
  measureUtf8Bytes,
  normalizeYearMonth,
  recalculateCompanyStorage,
  syncCompanyStorageFiles
} from './storage-engine.mjs';

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(payload);
}

async function readJsonBody(req) {
  // Firebase Cloud Functions (Express) pre-parses JSON bodies before invoking the handler
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      return req.body;
    }
    const text = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body);
    if (!text.trim()) return {};
    try {
      return JSON.parse(text);
    } catch (_) {
      throw new Error('Invalid JSON payload');
    }
  }
  if (req.rawBody) {
    const text = Buffer.isBuffer(req.rawBody) ? req.rawBody.toString('utf8') : String(req.rawBody);
    if (!text.trim()) return {};
    try {
      return JSON.parse(text);
    } catch (_) {
      throw new Error('Invalid JSON payload');
    }
  }
  if (req.readableEnded) {
    return {};
  }
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error('Request payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (_) {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function parsePagination(urlObj) {
  const page = Math.max(1, parseInt(urlObj.searchParams.get('page') || '1', 10) || 1);
  const pageSize = Math.min(50, Math.max(1, parseInt(urlObj.searchParams.get('pageSize') || '8', 10) || 8));
  const search = sanitizeStr(urlObj.searchParams.get('search') || '', 120);
  return { page, pageSize, offset: (page - 1) * pageSize, search };
}

function addDaysToIso(baseIso, days) {
  const start = baseIso ? new Date(baseIso) : new Date();
  const safeBase = Number.isNaN(start.getTime()) ? new Date() : start;
  const target = new Date(Math.max(safeBase.getTime(), Date.now()) + Number(days) * 86400000);
  return target.toISOString().slice(0, 10);
}

function nextCode(table, col, prefix, startNum) {
  const row = db.prepare(`SELECT COUNT(*) AS cnt FROM ${table}`).get();
  return `${prefix}-${startNum + Number(row.cnt) + 1}`;
}

export async function handleApiRequest(req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = (req.method || 'GET').toUpperCase();
  const ip = getClientIp(req);
  const ua = sanitizeStr(req.headers['user-agent'] || '', 220);

  // =========================================================================
  // 1. PUBLIC MASTER ADMIN AUTH ENDPOINTS (status, first-run bootstrap, login)
  // =========================================================================
  if (pathname === '/api/master-admin/auth/status' && method === 'GET') {
    const envAdmin = getEnvMasterAdminConfig();
    const adminCount = db.prepare('SELECT COUNT(*) AS cnt FROM admins').get().cnt;
    return sendJson(res, 200, {
      needsInitialSetup: !envAdmin && adminCount === 0,
      envOverrideActive: Boolean(envAdmin)
    });
  }

  if (pathname === '/api/master-admin/auth/bootstrap' && method === 'POST') {
    const envAdmin = getEnvMasterAdminConfig();
    const adminCount = db.prepare('SELECT COUNT(*) AS cnt FROM admins').get().cnt;
    if (envAdmin || adminCount > 0) {
      return sendJson(res, 403, { error: 'Master Admin account is already initialized. Please sign in.' });
    }
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }

    const name = sanitizeStr(body.name || 'Super Admin', 100);
    const email = sanitizeStr(body.email, 150).toLowerCase();
    const password = String(body.password || '');
    const confirmPassword = String(body.confirmPassword || '');

    if (!name || !isValidEmail(email)) {
      return sendJson(res, 400, { error: 'Enter a valid admin name and email address.' });
    }
    if (password.length < 8) {
      return sendJson(res, 400, { error: 'Master Admin password must be at least 8 characters.' });
    }
    if (password !== confirmPassword) {
      return sendJson(res, 400, { error: 'Passwords do not match.' });
    }

    const passwordHash = hashPassword(password);
    const info = db.prepare(`
      INSERT INTO admins (name, email, password_hash, role, status, last_login_at)
      VALUES (?, ?, ?, 'super_admin', 'Active', datetime('now'))
    `).run(name, email, passwordHash);

    const admin = { id: Number(info.lastInsertRowid), name, email, role: 'super_admin' };
    const session = createAdminSession(admin);
    writeLoginHistory(db, { actorType: 'master_admin', actorId: admin.id, email, status: 'Success', ip, userAgent: ua });
    writeAuditLog(db, {
      actorType: 'master_admin', actorId: admin.id, actorEmail: email,
      action: 'MASTER_ADMIN_BOOTSTRAPPED', resourceType: 'admins', resourceId: String(admin.id),
      details: 'First-run Super Admin claimed and hashed with scrypt', ip
    });

    return sendJson(res, 201, {
      token: session.token,
      csrfToken: session.csrfToken,
      admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role }
    });
  }

  if (pathname === '/api/master-admin/auth/login' && method === 'POST') {
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    const email = sanitizeStr(body.email, 150).toLowerCase();
    const password = String(body.password || '');

    if (!isValidEmail(email) || !password) {
      return sendJson(res, 400, { error: 'Enter a valid email address and password.' });
    }

    // Environment secret override always takes precedence when configured
    const envAdmin = getEnvMasterAdminConfig();
    if (envAdmin && timingSafeStringEqual(email, envAdmin.email)) {
      if (timingSafeStringEqual(password, envAdmin.password)) {
        const admin = { id: 0, name: 'Super Admin', email: envAdmin.email, role: 'super_admin' };
        const session = createAdminSession(admin);
        writeLoginHistory(db, { actorType: 'master_admin', actorId: 0, email, status: 'Success', ip, userAgent: ua });
        writeAuditLog(db, {
          actorType: 'master_admin', actorId: 0, actorEmail: email,
          action: 'ADMIN_LOGIN', resourceType: 'session', details: 'Authenticated via environment admin secret', ip
        });
        return sendJson(res, 200, {
          token: session.token,
          csrfToken: session.csrfToken,
          admin
        });
      }
      writeLoginHistory(db, { actorType: 'master_admin', email, status: 'Failed', failureReason: 'Invalid password', ip, userAgent: ua });
      return sendJson(res, 401, { error: 'Invalid email or password.' });
    }

    const row = db.prepare('SELECT id, name, email, password_hash, role, status FROM admins WHERE lower(email) = ?').get(email);
    if (!row || row.status !== 'Active' || !verifyPassword(password, row.password_hash)) {
      writeLoginHistory(db, {
        actorType: 'master_admin', actorId: row?.id || null, email, status: 'Failed',
        failureReason: row ? 'Invalid credentials or suspended account' : 'Unknown admin email', ip, userAgent: ua
      });
      return sendJson(res, 401, { error: 'Invalid email or password.' });
    }

    db.prepare("UPDATE admins SET last_login_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(row.id);
    const admin = { id: row.id, name: row.name, email: row.email, role: row.role };
    const session = createAdminSession(admin);
    writeLoginHistory(db, { actorType: 'master_admin', actorId: row.id, email: row.email, status: 'Success', ip, userAgent: ua });
    writeAuditLog(db, {
      actorType: 'master_admin', actorId: row.id, actorEmail: row.email,
      action: 'ADMIN_LOGIN', resourceType: 'session', details: `Signed in with role ${row.role}`, ip
    });

    return sendJson(res, 200, {
      token: session.token,
      csrfToken: session.csrfToken,
      admin
    });
  }

  // =========================================================================
  // 2. TENANT-ISOLATED API (/api/tenant/*) — STRICT company_id AUTHORIZATION
  // =========================================================================
  if (pathname.startsWith('/api/tenant/')) {
    if (pathname === '/api/tenant/auth/login' && method === 'POST') {
      let body;
      try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
      const email = sanitizeStr(body.email, 150).toLowerCase();
      const password = String(body.password || '');
      const user = db.prepare('SELECT id, company_id, name, email, password_hash, role, status FROM users WHERE lower(email) = ?').get(email);
      if (!user || user.status !== 'Active' || !verifyPassword(password, user.password_hash)) {
        writeLoginHistory(db, { actorType: 'tenant_user', actorId: user?.id || null, email, status: 'Failed', failureReason: 'Invalid tenant credentials', ip, userAgent: ua });
        return sendJson(res, 401, { error: 'Invalid email or password.' });
      }
      const session = createTenantSession(user);
      writeLoginHistory(db, { actorType: 'tenant_user', actorId: user.id, email: user.email, status: 'Success', ip, userAgent: ua });
      return sendJson(res, 200, {
        token: session.token,
        csrfToken: session.csrfToken,
        user: { id: user.id, companyId: user.company_id, name: user.name, email: user.email, role: user.role }
      });
    }

    const tenantSession = authenticateTenant(req);
    if (!tenantSession) {
      return sendJson(res, 401, { error: 'Tenant authentication required. Master Admin tokens cannot be used on tenant routes.' });
    }
    if (!verifyCsrf(req, tenantSession)) {
      return sendJson(res, 403, { error: 'CSRF validation failed.' });
    }

    // Explicitly block cross-tenant company_id spoofing attempts
    const requestedCompanyId = urlObj.searchParams.get('company_id');
    if (requestedCompanyId && Number(requestedCompanyId) !== Number(tenantSession.companyId)) {
      writeAuditLog(db, {
        actorType: 'tenant_user', actorId: tenantSession.userId, actorEmail: tenantSession.email,
        companyId: tenantSession.companyId, action: 'CROSS_TENANT_ACCESS_BLOCKED',
        resourceType: 'tenant_api', resourceId: String(requestedCompanyId),
        details: `Blocked attempt by company ${tenantSession.companyId} to access company ${requestedCompanyId}`, ip
      });
      return sendJson(res, 403, { error: 'Forbidden: cross-company tenant access denied.' });
    }

    if (pathname === '/api/tenant/records' && method === 'GET') {
      const company = db.prepare('SELECT id, company_code, company_name, subscription_plan, subscription_expiry_date, account_status FROM companies WHERE id = ?').get(tenantSession.companyId);
      const bookings = db.prepare('SELECT id, booking_ref, customer_name, route, amount_inr, status, booking_date FROM company_bookings WHERE company_id = ? ORDER BY booking_date DESC LIMIT 50').all(tenantSession.companyId);
      const invoices = db.prepare('SELECT id, invoice_number, subtotal_inr, gst_inr, total_inr, status, issued_date FROM invoices WHERE company_id = ? ORDER BY issued_date DESC LIMIT 50').all(tenantSession.companyId);
      return sendJson(res, 200, { company, bookings, invoices });
    }

    return sendJson(res, 404, { error: 'Tenant endpoint not found.' });
  }

  // =========================================================================
  // 2B. CRM WEBSITE & ANDROID APP LIVE DATA SYNC (/api/sync/crm-snapshot)
  //     Write-only, strictly scoped to the syncing account's own company_id.
  // =========================================================================
  if (pathname === '/api/sync/crm-snapshot' && method === 'POST') {
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }

    const source = body.source === 'travel_crm_android' ? 'Travel CRM Android App' : 'Travel CRM Website';
    const email = sanitizeStr(body.email, 150).toLowerCase();
    if (!isValidEmail(email)) {
      return sendJson(res, 400, { error: 'Valid account email is required for CRM sync.' });
    }

    const defaultName = email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) || 'Travel Agency';
    const companyName = sanitizeStr(body.company_name, 140) || `${defaultName} Travels`;
    const ownerName = sanitizeStr(body.owner_name, 120) || defaultName;
    const rawMobile = sanitizeStr(body.mobile_number, 25);
    const mobileNumber = isValidPhone(rawMobile) ? rawMobile : 'Not Provided';
    const address = sanitizeStr(body.address, 250);

    const sub = body.subscription && typeof body.subscription === 'object' ? body.subscription : null;
    const nowMs = Date.now();
    const toDateStr = (ms) => {
      const n = Number(ms);
      const d = Number.isFinite(n) && n > 0 ? new Date(n) : new Date();
      return d.toISOString().slice(0, 10);
    };

    let planName = 'Free Trial';
    let billingCycle = 'Pending';
    let subAmount = 0;
    let startDate = new Date().toISOString().slice(0, 10);
    let expiryDate = startDate;
    let accountStatus = 'Trial';
    let subStatus = 'Trial';
    let couponCode = '';

    if (sub && sub.plan_id) {
      const rawPlanId = sanitizeStr(sub.plan_id, 40).toUpperCase();
      const rawPlanName = sanitizeStr(sub.plan_name, 80);
      const isTrial = Boolean(sub.is_trial) || rawPlanId.includes('TRIAL');
      const priceInr = Math.max(0, Math.min(1000000, Math.round(Number(sub.price_inr) || 0)));
      const activatedAt = Number(sub.activated_at) || nowMs;
      const expiresAt = Number(sub.expires_at) || activatedAt;
      const isExpired = expiresAt <= nowMs;

      startDate = toDateStr(activatedAt);
      expiryDate = toDateStr(expiresAt);
      couponCode = sanitizeStr(sub.coupon_code, 40);
      subAmount = priceInr;

      if (isTrial) {
        planName = 'Free Trial';
        billingCycle = '1-Day Trial';
        subStatus = isExpired ? 'Expired' : 'Trial';
        accountStatus = isExpired ? 'Expired' : 'Trial';
      } else {
        if (rawPlanId.includes('YEAR') || priceInr >= 999) {
          planName = rawPlanName || 'Premium Plan';
          billingCycle = 'Yearly';
        } else if (rawPlanId.includes('SIX') || priceInr >= 599) {
          planName = rawPlanName || 'Standard Plan';
          billingCycle = '6 Months';
        } else {
          planName = rawPlanName || 'Starter Plan';
          billingCycle = 'Monthly';
        }
        subStatus = isExpired ? 'Expired' : 'Active';
        accountStatus = isExpired ? 'Expired' : 'Active';
      }
    }

    const incomingBookings = Array.isArray(body.bookings) ? body.bookings.slice(0, 200) : [];
    const reportedBookingsCount = Math.max(
      incomingBookings.length,
      Math.max(0, Math.min(1000000, Math.round(Number(body.stats?.bookings_count) || 0)))
    );

    let company = db.prepare('SELECT * FROM companies WHERE lower(email_address) = ?').get(email);
    let isNewCompany = false;

    if (!company) {
      isNewCompany = true;
      const companyCode = nextCode('companies', 'company_code', 'CMP', 1000);
      const info = db.prepare(`
        INSERT INTO companies (
          company_code, company_name, owner_name, mobile_number, email_address, address,
          subscription_plan, subscription_start_date, subscription_expiry_date, account_status, bookings_count
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        companyCode, companyName, ownerName, mobileNumber, email, address,
        planName, startDate, expiryDate, accountStatus, reportedBookingsCount
      );
      company = db.prepare('SELECT * FROM companies WHERE id = ?').get(Number(info.lastInsertRowid));

      db.prepare(`
        INSERT INTO notifications (company_id, title, message, category, channel, status)
        VALUES (?, ?, ?, 'Registration', 'In-App', 'Sent')
      `).run(
        company.id,
        `New company registered: ${companyName}`,
        `${ownerName} (${email}) synced from ${source} on ${planName}.`
      );

      writeAuditLog(db, {
        actorType: 'tenant_sync', actorId: String(company.id), actorEmail: email, companyId: company.id,
        action: 'CRM_COMPANY_SYNCED', resourceType: 'companies', resourceId: company.company_code,
        details: `Registered ${companyName} via ${source}`, ip
      });
      writeLoginHistory(db, {
        actorType: 'tenant_user', actorId: company.id, email, status: 'Success',
        failureReason: '', ip, userAgent: `${source} ${ua}`.trim().slice(0, 220)
      });
    } else {
      const nextName = sanitizeStr(body.company_name, 140) || company.company_name;
      const nextOwner = sanitizeStr(body.owner_name, 120) || company.owner_name;
      const nextMobile = isValidPhone(rawMobile) ? rawMobile : company.mobile_number;
      const nextAddr = address || company.address;
      const nextPlan = sub ? planName : company.subscription_plan;
      const nextStart = sub ? startDate : company.subscription_start_date;
      const nextExpiry = sub ? expiryDate : company.subscription_expiry_date;
      const nextStatus = sub ? accountStatus : company.account_status;

      db.prepare(`
        UPDATE companies
        SET company_name = ?, owner_name = ?, mobile_number = ?, address = ?,
            subscription_plan = ?, subscription_start_date = ?, subscription_expiry_date = ?,
            account_status = ?, bookings_count = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(nextName, nextOwner, nextMobile, nextAddr, nextPlan, nextStart, nextExpiry, nextStatus, reportedBookingsCount, company.id);
    }

    // Upsert company owner in users table scoped to company.id
    const existingUser = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(email);
    if (!existingUser) {
      const nonGuessableHash = hashPassword(`${email}:${Date.now()}:${Math.random()}`);
      db.prepare(`
        INSERT INTO users (company_id, name, email, mobile_number, password_hash, role, status, last_login_at)
        VALUES (?, ?, ?, ?, ?, 'Company Owner', 'Active', datetime('now'))
      `).run(company.id, ownerName, email, mobileNumber, nonGuessableHash);
    } else {
      db.prepare(`
        UPDATE users SET name = ?, mobile_number = ?, last_login_at = datetime('now'), updated_at = datetime('now')
        WHERE id = ? AND company_id = ?
      `).run(ownerName, mobileNumber, existingUser.id, company.id);
    }

    // Upsert subscription + deduplicated payment/invoice if paid plan activated
    if (sub && sub.plan_id) {
      const planRow = db.prepare('SELECT id FROM subscription_plans WHERE lower(name) = lower(?)').get(planName);
      const existingSub = db.prepare('SELECT * FROM subscriptions WHERE company_id = ? ORDER BY id DESC LIMIT 1').get(company.id);
      let subId;
      const subChanged = !existingSub || existingSub.plan_name !== planName || existingSub.expiry_date !== expiryDate || existingSub.status !== subStatus;

      if (!existingSub) {
        const subInfo = db.prepare(`
          INSERT INTO subscriptions (company_id, plan_id, plan_name, billing_cycle, amount_inr, start_date, expiry_date, status, auto_renew, coupon_code)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(company.id, planRow?.id || null, planName, billingCycle, subAmount, startDate, expiryDate, subStatus, subStatus === 'Active' ? 1 : 0, couponCode);
        subId = Number(subInfo.lastInsertRowid);
      } else {
        subId = existingSub.id;
        db.prepare(`
          UPDATE subscriptions
          SET plan_id = ?, plan_name = ?, billing_cycle = ?, amount_inr = ?, start_date = ?, expiry_date = ?, status = ?, coupon_code = ?, updated_at = datetime('now')
          WHERE id = ? AND company_id = ?
        `).run(planRow?.id || null, planName, billingCycle, subAmount, startDate, expiryDate, subStatus, couponCode, subId, company.id);
      }

      if (subChanged && !isNewCompany) {
        db.prepare(`
          INSERT INTO notifications (company_id, title, message, category, channel, status)
          VALUES (?, ?, ?, 'Billing', 'In-App', 'Sent')
        `).run(
          company.id,
          `Subscription updated: ${companyName}`,
          `Activated ${planName}${subAmount > 0 ? ` (₹${subAmount})` : ''} via ${source} until ${expiryDate}.`
        );
      }

      if (subAmount > 0) {
        const activatedBucket = Math.floor((Number(sub.activated_at) || nowMs) / 1000);
        const txRef = `SYNC-${company.id}-${sanitizeStr(sub.plan_id, 24)}-${activatedBucket}`;
        const existingPay = db.prepare('SELECT id FROM payments WHERE transaction_ref = ?').get(txRef);
        if (!existingPay) {
          const receiptNo = nextCode('payments', 'receipt_number', 'RCP-2026', 1000);
          const payInfo = db.prepare(`
            INSERT INTO payments (receipt_number, company_id, subscription_id, plan_name, amount_inr, payment_method, transaction_ref, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'Successful')
          `).run(receiptNo, company.id, subId, planName, subAmount, source === 'Travel CRM Android App' ? 'Android App UPI' : 'Website UPI', txRef);
          const gst = Math.round(subAmount * 0.18);
          db.prepare(`
            INSERT INTO invoices (invoice_number, company_id, payment_id, subtotal_inr, gst_inr, total_inr, status, issued_date, due_date)
            VALUES (?, ?, ?, ?, ?, ?, 'Paid', ?, ?)
          `).run(nextCode('invoices', 'invoice_number', 'SAAS-INV-2026', 2000), company.id, Number(payInfo.lastInsertRowid), subAmount, gst, subAmount + gst, startDate, startDate);
        }
      }
    }

    // Update measured CRM customer & operational DB byte telemetry on the company row
    const storageTelemetry = body.storage && typeof body.storage === 'object' ? body.storage : {};
    const customersCount = Math.max(
      0,
      Math.min(10000000, Math.round(Number(body.stats?.customers_count ?? storageTelemetry.customers_count) || 0))
    );
    const hasCustomerBytes = storageTelemetry.customer_data_bytes !== undefined && storageTelemetry.customer_data_bytes !== null;
    const customerDataBytes = hasCustomerBytes
      ? Math.max(0, Math.min(2 * 1024 * 1024 * 1024, Math.round(Number(storageTelemetry.customer_data_bytes) || 0)))
      : (Number(company.customer_data_bytes) || 0);
    const hasOtherDbBytes = storageTelemetry.other_db_bytes !== undefined && storageTelemetry.other_db_bytes !== null;
    const otherDbBytes = hasOtherDbBytes
      ? Math.max(0, Math.min(2 * 1024 * 1024 * 1024, Math.round(Number(storageTelemetry.other_db_bytes) || 0)))
      : (Number(company.other_db_bytes) || 0);

    db.prepare(`
      UPDATE companies
      SET customers_count = ?, customer_data_bytes = ?, other_db_bytes = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(customersCount, customerDataBytes, otherDbBytes, company.id);

    // Sync tenant bookings scoped strictly to company.id with exact per-booking byte size
    const isFullSync = Boolean(body.full_sync);
    const activeBookingRefs = new Set();
    if (incomingBookings.length > 0 || isFullSync) {
      const checkBooking = db.prepare('SELECT id FROM company_bookings WHERE booking_ref = ?');
      const insertBooking = db.prepare(`
        INSERT INTO company_bookings (company_id, booking_ref, customer_name, route, amount_inr, status, booking_date, data_size_bytes, created_month)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const updateBooking = db.prepare(`
        UPDATE company_bookings
        SET customer_name = ?, route = ?, amount_inr = ?, status = ?, booking_date = ?, data_size_bytes = ?, created_month = ?
        WHERE booking_ref = ? AND company_id = ?
      `);

      for (const bk of incomingBookings) {
        const rawRef = sanitizeStr(bk.ref || bk.id, 60);
        if (!rawRef) continue;
        const scopedRef = `C${company.id}-${rawRef}`.slice(0, 80);
        activeBookingRefs.add(scopedRef);
        const customerName = sanitizeStr(bk.customer_name || 'Customer', 120);
        const route = sanitizeStr(bk.route || 'Trip', 180);
        const amountInr = Math.max(0, Math.min(10000000, Math.round(Number(bk.amount_inr) || 0)));
        const status = sanitizeStr(bk.status || 'Active', 40);
        const bookingDate = sanitizeStr(bk.booking_date || startDate, 20);
        const createdMonth = normalizeYearMonth(bk.created_month || bookingDate);
        const reportedBytes = Math.max(0, Math.min(50 * 1024 * 1024, Math.round(Number(bk.data_size_bytes) || 0)));
        const exactDataBytes = reportedBytes > 0
          ? reportedBytes
          : measureUtf8Bytes({ ref: scopedRef, customer_name: customerName, route, amount_inr: amountInr, status, booking_date: bookingDate });

        if (checkBooking.get(scopedRef)) {
          updateBooking.run(customerName, route, amountInr, status, bookingDate, exactDataBytes, createdMonth, scopedRef, company.id);
        } else {
          insertBooking.run(company.id, scopedRef, customerName, route, amountInr, status, bookingDate, exactDataBytes, createdMonth);
        }
      }

      // Reconcile deleted bookings on full snapshot sync so deleted records immediately free storage
      if (isFullSync) {
        const existingBookings = db.prepare('SELECT id, booking_ref FROM company_bookings WHERE company_id = ?').all(company.id);
        const deleteBk = db.prepare('DELETE FROM company_bookings WHERE id = ? AND company_id = ?');
        const deleteBkFiles = db.prepare('DELETE FROM company_storage_files WHERE company_id = ? AND booking_ref = ?');
        for (const row of existingBookings) {
          if (!activeBookingRefs.has(row.booking_ref)) {
            deleteBk.run(row.id, company.id);
            deleteBkFiles.run(company.id, row.booking_ref);
          }
        }
      }
    }

    // Sync deduplicated uploaded files / PDFs / documents scoped strictly to company.id
    if (Array.isArray(body.storage_files)) {
      syncCompanyStorageFiles(db, company.id, body.storage_files, { fullSync: isFullSync });
    }

    // Automatically recalculate storage totals & monthly history on every sync
    const storageSummary = recalculateCompanyStorage(db, company.id);

    return sendJson(res, 200, {
      ok: true,
      company_code: company.company_code,
      storage_bytes: storageSummary ? storageSummary.total_storage_bytes : 0,
      synced_at: new Date().toISOString()
    });
  }

  // =========================================================================
  // 3. PROTECTED MASTER ADMIN API (/api/master-admin/*)
  // =========================================================================
  if (!pathname.startsWith('/api/master-admin/')) {
    return sendJson(res, 404, { error: 'API route not found.' });
  }

  const session = authenticateAdmin(req);
  if (!session) {
    return sendJson(res, 401, { error: 'Master Admin authentication required.' });
  }
  if (!verifyCsrf(req, session)) {
    return sendJson(res, 403, { error: 'CSRF token mismatch or missing X-Requested-With header.' });
  }

  if (pathname === '/api/master-admin/auth/me' && method === 'GET') {
    return sendJson(res, 200, {
      admin: { id: session.adminId, name: session.name, email: session.email, role: session.role },
      csrfToken: session.csrfToken
    });
  }

  if (pathname === '/api/master-admin/auth/logout' && method === 'POST') {
    const token = getBearerToken(req);
    writeAuditLog(db, {
      actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email,
      action: 'ADMIN_LOGOUT', resourceType: 'session', details: 'Master Admin signed out', ip
    });
    revokeAdminSession(token);
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === '/api/master-admin/auth/credentials' && method === 'PUT') {
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }

    const name = sanitizeStr(body.name, 100);
    const email = sanitizeStr(body.email, 150).toLowerCase();
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');
    const confirmNewPassword = String(body.confirmNewPassword || '');

    if (!name || name.length < 2) {
      return sendJson(res, 400, { error: 'Admin name must be at least 2 characters.' });
    }
    if (!isValidEmail(email)) {
      return sendJson(res, 400, { error: 'Please enter a valid admin email address.' });
    }
    if (!currentPassword) {
      return sendJson(res, 400, { error: 'Current password is required to save credential changes.' });
    }
    if (newPassword) {
      if (newPassword.length < 8) {
        return sendJson(res, 400, { error: 'New password must be at least 8 characters.' });
      }
      if (newPassword !== confirmNewPassword) {
        return sendJson(res, 400, { error: 'New password and confirm password do not match.' });
      }
    }

    if (session.adminId === 0) {
      return sendJson(res, 400, {
        error: 'This session uses environment-configured credentials. Update MASTER_ADMIN_EMAIL and MASTER_ADMIN_PASSWORD in your server environment secrets.'
      });
    }

    const adminRow = db.prepare('SELECT id, name, email, password_hash, role, status FROM admins WHERE id = ?').get(session.adminId);
    if (!adminRow || adminRow.status !== 'Active') {
      return sendJson(res, 404, { error: 'Admin account not found or inactive.' });
    }
    if (!verifyPassword(currentPassword, adminRow.password_hash)) {
      writeAuditLog(db, {
        actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email,
        action: 'ADMIN_CREDENTIALS_UPDATE_FAILED', resourceType: 'admins', resourceId: String(adminRow.id),
        details: 'Incorrect current password supplied during credentials update', ip
      });
      return sendJson(res, 401, { error: 'Current password is incorrect.' });
    }

    const duplicate = db.prepare('SELECT id FROM admins WHERE lower(email) = ? AND id != ?').get(email, adminRow.id);
    if (duplicate) {
      return sendJson(res, 409, { error: 'Another Master Admin account already uses that email address.' });
    }

    if (newPassword) {
      const nextHash = hashPassword(newPassword);
      db.prepare("UPDATE admins SET name = ?, email = ?, password_hash = ?, updated_at = datetime('now') WHERE id = ?")
        .run(name, email, nextHash, adminRow.id);
    } else {
      db.prepare("UPDATE admins SET name = ?, email = ?, updated_at = datetime('now') WHERE id = ?")
        .run(name, email, adminRow.id);
    }

    const updatedAdmin = { id: adminRow.id, name, email, role: adminRow.role };
    const oldToken = getBearerToken(req);
    const nextSession = createAdminSession(updatedAdmin);
    revokeAdminSession(oldToken);

    writeAuditLog(db, {
      actorType: 'master_admin', actorId: adminRow.id, actorEmail: email,
      action: 'ADMIN_CREDENTIALS_UPDATED', resourceType: 'admins', resourceId: String(adminRow.id),
      details: newPassword ? 'Updated Master Admin profile and rotated password' : 'Updated Master Admin profile details', ip
    });

    return sendJson(res, 200, {
      ok: true,
      token: nextSession.token,
      csrfToken: nextSession.csrfToken,
      admin: updatedAdmin,
      passwordChanged: Boolean(newPassword)
    });
  }

  // -------------------------------------------------------------------------
  // DASHBOARD ANALYTICS
  // -------------------------------------------------------------------------
  if (pathname === '/api/master-admin/dashboard' && method === 'GET') {
    const totalCompanies = db.prepare('SELECT COUNT(*) AS cnt FROM companies').get().cnt;
    const totalUsers = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
    const activeSubs = db.prepare("SELECT COUNT(*) AS cnt FROM subscriptions WHERE status = 'Active'").get().cnt;
    const trialSubs = db.prepare("SELECT COUNT(*) AS cnt FROM subscriptions WHERE status = 'Trial'").get().cnt;
    const expiredSubs = db.prepare("SELECT COUNT(*) AS cnt FROM subscriptions WHERE status IN ('Expired', 'Cancelled')").get().cnt;
    const expiringSoon = db.prepare(`
      SELECT COUNT(*) AS cnt FROM subscriptions
      WHERE status IN ('Active', 'Trial')
        AND date(expiry_date) >= date('now')
        AND date(expiry_date) <= date('now', '+7 days')
    `).get().cnt;
    const monthlyRevenue = db.prepare(`
      SELECT COALESCE(SUM(amount_inr - refund_amount), 0) AS total
      FROM payments
      WHERE status = 'Successful' AND strftime('%Y-%m', paid_at) = strftime('%Y-%m', 'now')
    `).get().total;
    const totalRevenue = db.prepare(`
      SELECT COALESCE(SUM(amount_inr - refund_amount), 0) AS total
      FROM payments WHERE status = 'Successful'
    `).get().total;
    const totalBookings = db.prepare('SELECT COALESCE(SUM(bookings_count), 0) AS total FROM companies').get().total;

    const recentCompanies = db.prepare(`
      SELECT c.id, c.company_code, c.company_name, c.subscription_plan, c.account_status, c.created_at,
             (SELECT COUNT(*) FROM users u WHERE u.company_id = c.id) AS users_count
      FROM companies c
      ORDER BY c.id DESC
      LIMIT 6
    `).all();

    const recentActivities = db.prepare(`
      SELECT id, title, message, category, created_at
      FROM notifications
      ORDER BY id DESC
      LIMIT 6
    `).all();

    // 6-month cumulative company growth from real saved company records
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const now = new Date();
    const growthSeries = [];
    const countUpToMonth = db.prepare("SELECT COUNT(*) AS cnt FROM companies WHERE strftime('%Y-%m', created_at) <= ?");
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const val = countUpToMonth.get(ym).cnt;
      growthSeries.push({ month: monthNames[d.getMonth()], count: val });
    }

    const calcPct = (curr, prev) => (prev > 0 ? Number((((curr - prev) / prev) * 100).toFixed(1)) : (curr > 0 ? 100 : 0));

    const thisMonthCompanies = db.prepare("SELECT COUNT(*) AS cnt FROM companies WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')").get().cnt;
    const prevMonthCompanies = db.prepare("SELECT COUNT(*) AS cnt FROM companies WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now', '-1 month')").get().cnt;
    const thisMonthUsers = db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')").get().cnt;
    const prevMonthUsers = db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now', '-1 month')").get().cnt;
    const thisMonthActiveSubs = db.prepare("SELECT COUNT(*) AS cnt FROM subscriptions WHERE status = 'Active' AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')").get().cnt;
    const prevMonthActiveSubs = db.prepare("SELECT COUNT(*) AS cnt FROM subscriptions WHERE status = 'Active' AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now', '-1 month')").get().cnt;
    const prevMonthRevenue = db.prepare("SELECT COALESCE(SUM(amount_inr - refund_amount), 0) AS total FROM payments WHERE status = 'Successful' AND strftime('%Y-%m', paid_at) = strftime('%Y-%m', 'now', '-1 month')").get().total;
    const thisMonthBookings = db.prepare("SELECT COUNT(*) AS cnt FROM company_bookings WHERE strftime('%Y-%m', booking_date) = strftime('%Y-%m', 'now')").get().cnt;
    const prevMonthBookings = db.prepare("SELECT COUNT(*) AS cnt FROM company_bookings WHERE strftime('%Y-%m', booking_date) = strftime('%Y-%m', 'now', '-1 month')").get().cnt;

    const dailyRegisteredCompanies = db.prepare(`
      SELECT COUNT(*) AS cnt FROM companies
      WHERE date(created_at) = date('now')
    `).get().cnt;
    const yesterdayRegisteredCompanies = db.prepare(`
      SELECT COUNT(*) AS cnt FROM companies
      WHERE date(created_at) = date('now', '-1 day')
    `).get().cnt;
    const dailyRevenue = db.prepare(`
      SELECT COALESCE(SUM(amount_inr - refund_amount), 0) AS total
      FROM payments
      WHERE status = 'Successful' AND date(paid_at) = date('now')
    `).get().total;
    const yesterdayRevenue = db.prepare(`
      SELECT COALESCE(SUM(amount_inr - refund_amount), 0) AS total
      FROM payments
      WHERE status = 'Successful' AND date(paid_at) = date('now', '-1 day')
    `).get().total;

    const storageSnapshot = getPlatformStorageOverview(db, { page: 1, pageSize: 5 });

    return sendJson(res, 200, {
      cards: {
        totalCompanies: { value: totalCompanies, growthPct: calcPct(thisMonthCompanies, prevMonthCompanies) },
        dailyRegisteredCompanies: { value: dailyRegisteredCompanies, yesterday: yesterdayRegisteredCompanies, growthPct: calcPct(dailyRegisteredCompanies, yesterdayRegisteredCompanies) },
        totalUsers: { value: totalUsers, growthPct: calcPct(thisMonthUsers, prevMonthUsers) },
        activeSubscriptions: { value: activeSubs, growthPct: calcPct(thisMonthActiveSubs, prevMonthActiveSubs) },
        expiredSubscriptions: { value: expiredSubs, expiringSoon },
        dailyRevenue: { value: dailyRevenue, yesterday: yesterdayRevenue, growthPct: calcPct(dailyRevenue, yesterdayRevenue) },
        monthlyRevenue: { value: monthlyRevenue, totalRevenue, growthPct: calcPct(monthlyRevenue, prevMonthRevenue) },
        totalBookings: { value: totalBookings, growthPct: calcPct(thisMonthBookings, prevMonthBookings) }
      },
      storageCards: storageSnapshot.cards,
      subscriptionsOverview: {
        total: totalCompanies,
        active: activeSubs,
        expired: expiredSubs,
        trial: trialSubs
      },
      companyGrowth: growthSeries,
      recentCompanies,
      recentActivities
    });
  }

  // -------------------------------------------------------------------------
  // CLOUD STORAGE MONITORING (COMPANY-WISE, BOOKING-WISE, MONTHLY & YEARLY)
  // -------------------------------------------------------------------------
  if (pathname === '/api/master-admin/storage/overview' && method === 'GET') {
    const { page, pageSize, search } = parsePagination(urlObj);
    const sort = sanitizeStr(urlObj.searchParams.get('sort') || 'storage_desc', 30);
    const overview = getPlatformStorageOverview(db, { search, sort, page, pageSize });
    return sendJson(res, 200, overview);
  }

  const storageCompanyMatch = pathname.match(/^\/api\/master-admin\/storage\/companies\/(\d+)$/);
  if (storageCompanyMatch && method === 'GET') {
    const companyId = Number(storageCompanyMatch[1]);
    const bookingSearch = sanitizeStr(urlObj.searchParams.get('search') || '', 120);
    const bookingPage = Math.max(1, parseInt(urlObj.searchParams.get('page') || '1', 10) || 1);
    const bookingPageSize = Math.min(50, Math.max(1, parseInt(urlObj.searchParams.get('pageSize') || '10', 10) || 10));
    const detail = getCompanyStorageDetail(db, companyId, { bookingSearch, bookingPage, bookingPageSize });
    if (!detail) return sendJson(res, 404, { error: 'Registered company not found.' });
    return sendJson(res, 200, detail);
  }

  if (pathname === '/api/master-admin/storage/reports' && method === 'GET') {
    const granularity = urlObj.searchParams.get('granularity') === 'yearly' ? 'yearly' : 'monthly';
    const companyId = sanitizeStr(urlObj.searchParams.get('companyId') || 'ALL', 20);
    const from = sanitizeStr(urlObj.searchParams.get('from') || '', 20);
    const to = sanitizeStr(urlObj.searchParams.get('to') || '', 20);
    const report = getStorageUsageReport(db, { granularity, companyId, from, to });
    return sendJson(res, 200, report);
  }

  const storageFileDelMatch = pathname.match(/^\/api\/master-admin\/storage\/files\/(\d+)$/);
  if (storageFileDelMatch && method === 'DELETE') {
    if (!hasRolePermission(session.role, 'companies')) return sendJson(res, 403, { error: 'Insufficient role permissions.' });
    const fileId = Number(storageFileDelMatch[1]);
    const existing = db.prepare('SELECT id, company_id, file_name, size_bytes FROM company_storage_files WHERE id = ?').get(fileId);
    if (!existing) return sendJson(res, 404, { error: 'Stored file record not found.' });
    db.prepare('DELETE FROM company_storage_files WHERE id = ?').run(fileId);
    const updated = recalculateCompanyStorage(db, existing.company_id);
    writeAuditLog(db, {
      actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email, companyId: existing.company_id,
      action: 'STORAGE_FILE_REMOVED', resourceType: 'company_storage_files', resourceId: String(fileId),
      details: `Removed stored file ${existing.file_name} (${existing.size_bytes} bytes)`, ip
    });
    return sendJson(res, 200, { ok: true, updatedStorageBytes: updated ? updated.total_storage_bytes : 0 });
  }

  // -------------------------------------------------------------------------
  // COMPANIES MANAGEMENT (CRUD + Search + Pagination)
  // -------------------------------------------------------------------------
  if (pathname === '/api/master-admin/companies' && method === 'GET') {
    const { page, pageSize, offset, search } = parsePagination(urlObj);
    const statusFilter = sanitizeStr(urlObj.searchParams.get('status') || 'ALL', 40);
    const planFilter = sanitizeStr(urlObj.searchParams.get('plan') || 'ALL', 60);

    const where = [];
    const params = [];
    if (search) {
      where.push('(company_code LIKE ? OR company_name LIKE ? OR owner_name LIKE ? OR email_address LIKE ? OR mobile_number LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like, like, like);
    }
    if (statusFilter !== 'ALL') {
      where.push('account_status = ?');
      params.push(statusFilter);
    }
    if (planFilter !== 'ALL') {
      where.push('subscription_plan = ?');
      params.push(planFilter);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = db.prepare(`SELECT COUNT(*) AS cnt FROM companies ${whereSql}`).get(...params).cnt;
    const rows = db.prepare(`
      SELECT c.*, (SELECT COUNT(*) FROM users u WHERE u.company_id = c.id) AS users_count
      FROM companies c ${whereSql}
      ORDER BY c.id DESC
      LIMIT ? OFFSET ?
    `).all(...params, pageSize, offset);

    return sendJson(res, 200, { items: rows, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) });
  }

  if (pathname === '/api/master-admin/companies' && method === 'POST') {
    if (!hasRolePermission(session.role, 'companies')) return sendJson(res, 403, { error: 'Insufficient role permissions.' });
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }

    const companyName = sanitizeStr(body.company_name, 140);
    const ownerName = sanitizeStr(body.owner_name, 120);
    const mobileNumber = sanitizeStr(body.mobile_number, 25);
    const emailAddress = sanitizeStr(body.email_address, 150).toLowerCase();
    const address = sanitizeStr(body.address, 250);
    const planName = sanitizeStr(body.subscription_plan || 'Starter Plan', 60);
    const startDate = sanitizeStr(body.subscription_start_date || new Date().toISOString().slice(0, 10), 20);
    const planRow = db.prepare('SELECT id, name, duration_days, price_monthly FROM subscription_plans WHERE name = ?').get(planName);
    const expiryDate = sanitizeStr(body.subscription_expiry_date || addDaysToIso(startDate, planRow?.duration_days || 30), 20);
    const accountStatus = ['Active', 'Trial', 'Suspended', 'Expired'].includes(body.account_status) ? body.account_status : (planName === 'Free Trial' ? 'Trial' : 'Active');

    if (!companyName || !ownerName || !isValidPhone(mobileNumber) || !isValidEmail(emailAddress)) {
      return sendJson(res, 400, { error: 'Company name, owner name, valid 10+ digit mobile number, and valid email are required.' });
    }

    const companyCode = nextCode('companies', 'company_code', 'CMP', 1000);
    try {
      const info = db.prepare(`
        INSERT INTO companies (company_code, company_name, owner_name, mobile_number, email_address, address, subscription_plan, subscription_start_date, subscription_expiry_date, account_status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(companyCode, companyName, ownerName, mobileNumber, emailAddress, address, planName, startDate, expiryDate, accountStatus);
      const companyId = Number(info.lastInsertRowid);

      db.prepare(`
        INSERT INTO subscriptions (company_id, plan_id, plan_name, billing_cycle, amount_inr, start_date, expiry_date, status, coupon_code)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(companyId, planRow?.id || null, planName, planName === 'Free Trial' ? '1-Day Trial' : 'Monthly', planRow?.price_monthly || 0, startDate, expiryDate, accountStatus === 'Trial' ? 'Trial' : 'Active', planName === 'Free Trial' ? 'Demo1day' : '');

      db.prepare(`
        INSERT INTO notifications (company_id, title, message, category, channel)
        VALUES (?, ?, ?, 'Registration', 'In-App & Email')
      `).run(companyId, `New company registered: ${companyName}`, `${ownerName} registered ${companyName} on ${planName}.`);

      recalculateCompanyStorage(db, companyId);
      writeAuditLog(db, {
        actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email, companyId,
        action: 'COMPANY_CREATED', resourceType: 'companies', resourceId: companyCode,
        details: `Registered ${companyName} (${planName})`, ip
      });
      return sendJson(res, 201, { id: companyId, company_code: companyCode });
    } catch (err) {
      return sendJson(res, 409, { error: 'A company with that email already exists.' });
    }
  }

  const companyMatch = pathname.match(/^\/api\/master-admin\/companies\/(\d+)$/);
  if (companyMatch && method === 'PUT') {
    if (!hasRolePermission(session.role, 'companies')) return sendJson(res, 403, { error: 'Insufficient role permissions.' });
    const id = Number(companyMatch[1]);
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }

    const existing = db.prepare('SELECT * FROM companies WHERE id = ?').get(id);
    if (!existing) return sendJson(res, 404, { error: 'Company not found.' });

    const companyName = sanitizeStr(body.company_name || existing.company_name, 140);
    const ownerName = sanitizeStr(body.owner_name || existing.owner_name, 120);
    const mobileNumber = sanitizeStr(body.mobile_number || existing.mobile_number, 25);
    const emailAddress = sanitizeStr(body.email_address || existing.email_address, 150).toLowerCase();
    const address = sanitizeStr(body.address ?? existing.address, 250);
    const planName = sanitizeStr(body.subscription_plan || existing.subscription_plan, 60);
    const startDate = sanitizeStr(body.subscription_start_date || existing.subscription_start_date, 20);
    const expiryDate = sanitizeStr(body.subscription_expiry_date || existing.subscription_expiry_date, 20);
    const accountStatus = ['Active', 'Trial', 'Suspended', 'Expired'].includes(body.account_status) ? body.account_status : existing.account_status;

    if (!companyName || !ownerName || !isValidPhone(mobileNumber) || !isValidEmail(emailAddress)) {
      return sendJson(res, 400, { error: 'Please provide valid company details.' });
    }

    db.prepare(`
      UPDATE companies
      SET company_name = ?, owner_name = ?, mobile_number = ?, email_address = ?, address = ?,
          subscription_plan = ?, subscription_start_date = ?, subscription_expiry_date = ?, account_status = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(companyName, ownerName, mobileNumber, emailAddress, address, planName, startDate, expiryDate, accountStatus, id);

    db.prepare(`
      UPDATE subscriptions SET plan_name = ?, start_date = ?, expiry_date = ?, status = ?, updated_at = datetime('now')
      WHERE company_id = ?
    `).run(planName, startDate, expiryDate, accountStatus === 'Suspended' ? 'Cancelled' : accountStatus, id);

    writeAuditLog(db, {
      actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email, companyId: id,
      action: 'COMPANY_UPDATED', resourceType: 'companies', resourceId: existing.company_code,
      details: `Updated ${companyName} (${accountStatus})`, ip
    });
    return sendJson(res, 200, { ok: true });
  }

  if (companyMatch && method === 'DELETE') {
    if (!hasRolePermission(session.role, 'companies')) return sendJson(res, 403, { error: 'Insufficient role permissions.' });
    const id = Number(companyMatch[1]);
    const existing = db.prepare('SELECT company_code, company_name FROM companies WHERE id = ?').get(id);
    if (!existing) return sendJson(res, 404, { error: 'Company not found.' });
    db.prepare('DELETE FROM companies WHERE id = ?').run(id);
    writeAuditLog(db, {
      actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email,
      action: 'COMPANY_DELETED', resourceType: 'companies', resourceId: existing.company_code,
      details: `Removed company ${existing.company_name}`, ip
    });
    return sendJson(res, 200, { ok: true });
  }

  // -------------------------------------------------------------------------
  // SUBSCRIPTIONS MANAGEMENT (List, Upgrade, Renew, Cancel, Notify Expiry)
  // -------------------------------------------------------------------------
  if (pathname === '/api/master-admin/subscriptions' && method === 'GET') {
    const { page, pageSize, offset, search } = parsePagination(urlObj);
    const statusFilter = sanitizeStr(urlObj.searchParams.get('status') || 'ALL', 40);
    const where = [];
    const params = [];
    if (search) {
      where.push('(c.company_name LIKE ? OR c.company_code LIKE ? OR s.plan_name LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (statusFilter === 'EXPIRING_SOON') {
      where.push("s.status IN ('Active', 'Trial') AND date(s.expiry_date) >= date('now') AND date(s.expiry_date) <= date('now', '+7 days')");
    } else if (statusFilter !== 'ALL') {
      where.push('s.status = ?');
      params.push(statusFilter);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = db.prepare(`SELECT COUNT(*) AS cnt FROM subscriptions s JOIN companies c ON c.id = s.company_id ${whereSql}`).get(...params).cnt;
    const items = db.prepare(`
      SELECT s.*, c.company_code, c.company_name, c.owner_name, c.email_address, c.mobile_number
      FROM subscriptions s
      JOIN companies c ON c.id = s.company_id
      ${whereSql}
      ORDER BY s.id DESC
      LIMIT ? OFFSET ?
    `).all(...params, pageSize, offset);

    return sendJson(res, 200, { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) });
  }

  const subActionMatch = pathname.match(/^\/api\/master-admin\/subscriptions\/(\d+)\/(upgrade|renew|cancel|notify-expiry)$/);
  if (subActionMatch && method === 'POST') {
    if (!hasRolePermission(session.role, 'subscriptions')) return sendJson(res, 403, { error: 'Insufficient role permissions.' });
    const subId = Number(subActionMatch[1]);
    const action = subActionMatch[2];
    const sub = db.prepare(`
      SELECT s.*, c.company_name, c.email_address FROM subscriptions s
      JOIN companies c ON c.id = s.company_id WHERE s.id = ?
    `).get(subId);
    if (!sub) return sendJson(res, 404, { error: 'Subscription not found.' });

    let body = {};
    try { body = await readJsonBody(req); } catch (_) {}

    if (action === 'upgrade') {
      const targetPlanName = sanitizeStr(body.plan_name || 'Premium Plan', 60);
      const billingCycle = sanitizeStr(body.billing_cycle || 'Yearly', 30);
      const planRow = db.prepare('SELECT * FROM subscription_plans WHERE name = ?').get(targetPlanName);
      if (!planRow) return sendJson(res, 400, { error: 'Selected plan not found.' });

      const days = billingCycle === 'Yearly' ? 365 : (billingCycle === '6 Months' ? 180 : (planRow.duration_days || 30));
      const amount = billingCycle === 'Yearly' ? planRow.price_yearly : (billingCycle === '6 Months' ? planRow.price_six_months : planRow.price_monthly);
      const newStart = new Date().toISOString().slice(0, 10);
      const newExpiry = addDaysToIso(newStart, days);
      const newStatus = planRow.name === 'Free Trial' ? 'Trial' : 'Active';

      db.prepare(`
        UPDATE subscriptions SET plan_id = ?, plan_name = ?, billing_cycle = ?, amount_inr = ?, start_date = ?, expiry_date = ?, status = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(planRow.id, planRow.name, billingCycle, amount, newStart, newExpiry, newStatus, subId);

      db.prepare(`
        UPDATE companies SET subscription_plan = ?, subscription_start_date = ?, subscription_expiry_date = ?, account_status = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(planRow.name, newStart, newExpiry, newStatus, sub.company_id);

      if (amount > 0) {
        const receiptNo = nextCode('payments', 'receipt_number', 'RCP-2026', 1000);
        const payInfo = db.prepare(`
          INSERT INTO payments (receipt_number, company_id, subscription_id, plan_name, amount_inr, payment_method, transaction_ref, status)
          VALUES (?, ?, ?, ?, ?, 'UPI', ?, 'Successful')
        `).run(receiptNo, sub.company_id, subId, planRow.name, amount, `UPG${Date.now().toString().slice(-7)}`);
        const gst = Math.round(amount * 0.18);
        db.prepare(`
          INSERT INTO invoices (invoice_number, company_id, payment_id, subtotal_inr, gst_inr, total_inr, status, issued_date, due_date)
          VALUES (?, ?, ?, ?, ?, ?, 'Paid', ?, ?)
        `).run(nextCode('invoices', 'invoice_number', 'SAAS-INV-2026', 2000), sub.company_id, Number(payInfo.lastInsertRowid), amount, gst, amount + gst, newStart, newStart);
      }

      db.prepare(`
        INSERT INTO notifications (company_id, title, message, category, channel)
        VALUES (?, ?, ?, 'Billing', 'In-App & Email')
      `).run(sub.company_id, `Subscription upgraded: ${sub.company_name}`, `Upgraded to ${planRow.name} (${billingCycle}) valid until ${newExpiry}.`);

      writeAuditLog(db, {
        actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email, companyId: sub.company_id,
        action: 'SUBSCRIPTION_UPGRADED', resourceType: 'subscriptions', resourceId: String(subId),
        details: `Upgraded ${sub.company_name} to ${planRow.name} (${billingCycle}, ₹${amount})`, ip
      });
      return sendJson(res, 200, { ok: true, plan_name: planRow.name, expiry_date: newExpiry });
    }

    if (action === 'renew') {
      const days = Number(body.days) || 30;
      const planRow = db.prepare('SELECT * FROM subscription_plans WHERE name = ?').get(sub.plan_name);
      const amount = days >= 365 ? (planRow?.price_yearly || sub.amount_inr || 999) : (days >= 180 ? (planRow?.price_six_months || 599) : (planRow?.price_monthly || sub.amount_inr || 99));
      const newExpiry = addDaysToIso(sub.expiry_date, days);
      db.prepare("UPDATE subscriptions SET expiry_date = ?, status = 'Active', amount_inr = ?, updated_at = datetime('now') WHERE id = ?").run(newExpiry, amount, subId);
      db.prepare("UPDATE companies SET subscription_expiry_date = ?, account_status = 'Active', updated_at = datetime('now') WHERE id = ?").run(newExpiry, sub.company_id);

      if (amount > 0) {
        const receiptNo = nextCode('payments', 'receipt_number', 'RCP-2026', 1000);
        const payInfo = db.prepare(`
          INSERT INTO payments (receipt_number, company_id, subscription_id, plan_name, amount_inr, payment_method, transaction_ref, status)
          VALUES (?, ?, ?, ?, ?, 'UPI', ?, 'Successful')
        `).run(receiptNo, sub.company_id, subId, sub.plan_name, amount, `RNW${Date.now().toString().slice(-7)}`);
        const gst = Math.round(amount * 0.18);
        const today = new Date().toISOString().slice(0, 10);
        db.prepare(`
          INSERT INTO invoices (invoice_number, company_id, payment_id, subtotal_inr, gst_inr, total_inr, status, issued_date, due_date)
          VALUES (?, ?, ?, ?, ?, ?, 'Paid', ?, ?)
        `).run(nextCode('invoices', 'invoice_number', 'SAAS-INV-2026', 2000), sub.company_id, Number(payInfo.lastInsertRowid), amount, gst, amount + gst, today, today);
      }

      db.prepare(`
        INSERT INTO notifications (company_id, title, message, category, channel)
        VALUES (?, ?, ?, 'Billing', 'In-App & Email')
      `).run(sub.company_id, `Subscription renewed: ${sub.company_name} (₹${amount})`, `${sub.plan_name} renewed for ${days} days until ${newExpiry}.`);

      writeAuditLog(db, {
        actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email, companyId: sub.company_id,
        action: 'SUBSCRIPTION_RENEWED', resourceType: 'subscriptions', resourceId: String(subId),
        details: `Renewed ${sub.company_name} (+${days} days, ₹${amount})`, ip
      });
      return sendJson(res, 200, { ok: true, expiry_date: newExpiry });
    }

    if (action === 'cancel') {
      db.prepare("UPDATE subscriptions SET status = 'Cancelled', auto_renew = 0, updated_at = datetime('now') WHERE id = ?").run(subId);
      db.prepare("UPDATE companies SET account_status = 'Expired', updated_at = datetime('now') WHERE id = ?").run(sub.company_id);
      db.prepare(`
        INSERT INTO notifications (company_id, title, message, category, channel)
        VALUES (?, ?, ?, 'Expiry Alert', 'Email & SMS')
      `).run(sub.company_id, `Subscription cancelled: ${sub.company_name}`, `${sub.plan_name} was cancelled by Master Admin.`);
      writeAuditLog(db, {
        actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email, companyId: sub.company_id,
        action: 'SUBSCRIPTION_CANCELLED', resourceType: 'subscriptions', resourceId: String(subId),
        details: `Cancelled subscription for ${sub.company_name}`, ip
      });
      return sendJson(res, 200, { ok: true });
    }

    if (action === 'notify-expiry') {
      db.prepare(`
        INSERT INTO notifications (company_id, title, message, category, channel)
        VALUES (?, ?, ?, 'Expiry Alert', 'Email & SMS')
      `).run(
        sub.company_id,
        `Subscription expiring: ${sub.company_name}`,
        `Reminder dispatched to ${sub.email_address}: Your ${sub.plan_name} expires on ${sub.expiry_date}. Renew to avoid interruption.`
      );
      writeAuditLog(db, {
        actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email, companyId: sub.company_id,
        action: 'EXPIRY_NOTIFICATION_SENT', resourceType: 'notifications', resourceId: String(subId),
        details: `Sent expiry reminder to ${sub.company_name}`, ip
      });
      return sendJson(res, 200, { ok: true });
    }
  }

  // -------------------------------------------------------------------------
  // USERS MANAGEMENT
  // -------------------------------------------------------------------------
  if (pathname === '/api/master-admin/users' && method === 'GET') {
    const { page, pageSize, offset, search } = parsePagination(urlObj);
    const companyFilter = urlObj.searchParams.get('companyId') || 'ALL';
    const where = [];
    const params = [];
    if (search) {
      where.push('(u.name LIKE ? OR u.email LIKE ? OR u.mobile_number LIKE ? OR c.company_name LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }
    if (companyFilter !== 'ALL') {
      where.push('u.company_id = ?');
      params.push(Number(companyFilter));
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = db.prepare(`SELECT COUNT(*) AS cnt FROM users u JOIN companies c ON c.id = u.company_id ${whereSql}`).get(...params).cnt;
    const items = db.prepare(`
      SELECT u.id, u.company_id, u.name, u.email, u.mobile_number, u.role, u.status, u.last_login_at, u.created_at,
             c.company_code, c.company_name
      FROM users u
      JOIN companies c ON c.id = u.company_id
      ${whereSql}
      ORDER BY u.id DESC
      LIMIT ? OFFSET ?
    `).all(...params, pageSize, offset);
    const companiesList = db.prepare('SELECT id, company_code, company_name FROM companies ORDER BY company_name ASC').all();
    return sendJson(res, 200, { items, companiesList, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) });
  }

  if (pathname === '/api/master-admin/users' && method === 'POST') {
    if (!hasRolePermission(session.role, 'users')) return sendJson(res, 403, { error: 'Insufficient role permissions.' });
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    const companyId = Number(body.company_id);
    const name = sanitizeStr(body.name, 120);
    const email = sanitizeStr(body.email, 150).toLowerCase();
    const mobile = sanitizeStr(body.mobile_number, 25);
    const password = String(body.password || '');
    const role = sanitizeStr(body.role || 'Fleet Manager', 50);

    if (!companyId || !name || !isValidEmail(email) || !isValidPhone(mobile) || password.length < 6) {
      return sendJson(res, 400, { error: 'Company, name, valid email, valid phone, and password (min 6 chars) are required.' });
    }
    try {
      const info = db.prepare(`
        INSERT INTO users (company_id, name, email, mobile_number, password_hash, role, status)
        VALUES (?, ?, ?, ?, ?, ?, 'Active')
      `).run(companyId, name, email, mobile, hashPassword(password), role);

      db.prepare(`
        INSERT INTO notifications (company_id, title, message, category, channel)
        VALUES (?, ?, ?, 'Users', 'In-App')
      `).run(companyId, `New user added: ${email}`, `${name} (${role}) was added to company #${companyId}.`);

      writeAuditLog(db, {
        actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email, companyId,
        action: 'USER_CREATED', resourceType: 'users', resourceId: String(info.lastInsertRowid),
        details: `Created tenant user ${email} (${role})`, ip
      });
      return sendJson(res, 201, { id: Number(info.lastInsertRowid) });
    } catch (_) {
      return sendJson(res, 409, { error: 'A user with this email already exists.' });
    }
  }

  const userToggleMatch = pathname.match(/^\/api\/master-admin\/users\/(\d+)\/status$/);
  if (userToggleMatch && method === 'PATCH') {
    if (!hasRolePermission(session.role, 'users')) return sendJson(res, 403, { error: 'Insufficient role permissions.' });
    const id = Number(userToggleMatch[1]);
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    const newStatus = body.status === 'Inactive' ? 'Inactive' : 'Active';
    const user = db.prepare('SELECT id, company_id, email FROM users WHERE id = ?').get(id);
    if (!user) return sendJson(res, 404, { error: 'User not found.' });
    db.prepare("UPDATE users SET status = ?, updated_at = datetime('now') WHERE id = ?").run(newStatus, id);
    writeAuditLog(db, {
      actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email, companyId: user.company_id,
      action: 'USER_STATUS_CHANGED', resourceType: 'users', resourceId: String(id),
      details: `Set ${user.email} status to ${newStatus}`, ip
    });
    return sendJson(res, 200, { ok: true, status: newStatus });
  }

  const userDeleteMatch = pathname.match(/^\/api\/master-admin\/users\/(\d+)$/);
  if (userDeleteMatch && method === 'DELETE') {
    if (!hasRolePermission(session.role, 'users')) return sendJson(res, 403, { error: 'Insufficient role permissions.' });
    const id = Number(userDeleteMatch[1]);
    const user = db.prepare('SELECT id, company_id, name, email FROM users WHERE id = ?').get(id);
    if (!user) return sendJson(res, 404, { error: 'User not found.' });
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    writeAuditLog(db, {
      actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email, companyId: user.company_id,
      action: 'USER_DELETED', resourceType: 'users', resourceId: String(id),
      details: `Deleted tenant user ${user.name} (${user.email})`, ip
    });
    return sendJson(res, 200, { ok: true });
  }

  // -------------------------------------------------------------------------
  // PLANS & PRICING MANAGEMENT
  // -------------------------------------------------------------------------
  if (pathname === '/api/master-admin/plans' && method === 'GET') {
    const items = db.prepare('SELECT * FROM subscription_plans ORDER BY price_monthly ASC').all().map(p => ({
      ...p,
      features: JSON.parse(p.features_json || '[]')
    }));
    return sendJson(res, 200, { items });
  }

  if (pathname === '/api/master-admin/plans' && method === 'POST') {
    if (!hasRolePermission(session.role, 'plans')) return sendJson(res, 403, { error: 'Insufficient role permissions.' });
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    const name = sanitizeStr(body.name, 80);
    const tier = sanitizeStr(body.tier || name, 50);
    const code = sanitizeStr(body.code || name.toUpperCase().replace(/[^A-Z0-9]+/g, '_'), 40);
    const priceMonthly = Math.max(0, Number(body.price_monthly) || 0);
    const priceSix = Math.max(0, Number(body.price_six_months) || 0);
    const priceYearly = Math.max(0, Number(body.price_yearly) || 0);
    const durationDays = Math.max(1, Number(body.duration_days) || 30);
    const maxUsers = Math.max(1, Number(body.max_users) || 5);
    const maxVehicles = Math.max(1, Number(body.max_vehicles) || 25);
    const features = Array.isArray(body.features) ? body.features.map(f => sanitizeStr(f, 160)).filter(Boolean) : [];
    if (!name) return sendJson(res, 400, { error: 'Plan name is required.' });
    try {
      const info = db.prepare(`
        INSERT INTO subscription_plans (code, name, tier, price_monthly, price_six_months, price_yearly, duration_days, max_users, max_vehicles, features_json, is_active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `).run(code, name, tier, priceMonthly, priceSix, priceYearly, durationDays, maxUsers, maxVehicles, JSON.stringify(features));
      writeAuditLog(db, {
        actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email,
        action: 'PLAN_CREATED', resourceType: 'subscription_plans', resourceId: String(info.lastInsertRowid),
        details: `Created plan ${name} (₹${priceMonthly}/mo)`, ip
      });
      return sendJson(res, 201, { id: Number(info.lastInsertRowid) });
    } catch (_) {
      return sendJson(res, 409, { error: 'Plan code already exists.' });
    }
  }

  const planMatch = pathname.match(/^\/api\/master-admin\/plans\/(\d+)$/);
  if (planMatch && method === 'PUT') {
    if (!hasRolePermission(session.role, 'plans')) return sendJson(res, 403, { error: 'Insufficient role permissions.' });
    const id = Number(planMatch[1]);
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    const existing = db.prepare('SELECT * FROM subscription_plans WHERE id = ?').get(id);
    if (!existing) return sendJson(res, 404, { error: 'Plan not found.' });
    const name = sanitizeStr(body.name || existing.name, 80);
    const priceMonthly = Math.max(0, Number(body.price_monthly ?? existing.price_monthly) || 0);
    const priceSix = Math.max(0, Number(body.price_six_months ?? existing.price_six_months) || 0);
    const priceYearly = Math.max(0, Number(body.price_yearly ?? existing.price_yearly) || 0);
    const maxUsers = Math.max(1, Number(body.max_users ?? existing.max_users) || 5);
    const maxVehicles = Math.max(1, Number(body.max_vehicles ?? existing.max_vehicles) || 25);
    const isActive = body.is_active === undefined ? existing.is_active : (body.is_active ? 1 : 0);
    const featuresJson = Array.isArray(body.features) ? JSON.stringify(body.features.map(f => sanitizeStr(f, 160)).filter(Boolean)) : existing.features_json;
    db.prepare(`
      UPDATE subscription_plans
      SET name = ?, price_monthly = ?, price_six_months = ?, price_yearly = ?, max_users = ?, max_vehicles = ?, features_json = ?, is_active = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(name, priceMonthly, priceSix, priceYearly, maxUsers, maxVehicles, featuresJson, isActive, id);
    writeAuditLog(db, {
      actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email,
      action: 'PLAN_UPDATED', resourceType: 'subscription_plans', resourceId: String(id),
      details: `Updated plan ${name} (₹${priceMonthly}/mo)`, ip
    });
    return sendJson(res, 200, { ok: true });
  }

  // -------------------------------------------------------------------------
  // PAYMENTS MANAGEMENT (Summary, History, Record, Refund, Receipt)
  // -------------------------------------------------------------------------
  if (pathname === '/api/master-admin/payments' && method === 'GET') {
    const { page, pageSize, offset, search } = parsePagination(urlObj);
    const statusFilter = sanitizeStr(urlObj.searchParams.get('status') || 'ALL', 40);
    const where = [];
    const params = [];
    if (search) {
      where.push('(p.receipt_number LIKE ? OR p.transaction_ref LIKE ? OR c.company_name LIKE ? OR p.plan_name LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }
    if (statusFilter !== 'ALL') {
      where.push('p.status = ?');
      params.push(statusFilter);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = db.prepare(`SELECT COUNT(*) AS cnt FROM payments p JOIN companies c ON c.id = p.company_id ${whereSql}`).get(...params).cnt;
    const items = db.prepare(`
      SELECT p.*, c.company_code, c.company_name, c.owner_name, c.email_address, c.address
      FROM payments p
      JOIN companies c ON c.id = p.company_id
      ${whereSql}
      ORDER BY p.id DESC
      LIMIT ? OFFSET ?
    `).all(...params, pageSize, offset);

    const summary = {
      totalRevenue: db.prepare("SELECT COALESCE(SUM(amount_inr - refund_amount), 0) AS v FROM payments WHERE status IN ('Successful', 'Refunded')").get().v,
      monthlyRevenue: db.prepare("SELECT COALESCE(SUM(amount_inr - refund_amount), 0) AS v FROM payments WHERE status IN ('Successful', 'Refunded') AND strftime('%Y-%m', paid_at) = strftime('%Y-%m', 'now')").get().v,
      successfulCount: db.prepare("SELECT COUNT(*) AS v FROM payments WHERE status = 'Successful'").get().v,
      failedCount: db.prepare("SELECT COUNT(*) AS v FROM payments WHERE status = 'Failed'").get().v,
      pendingCount: db.prepare("SELECT COUNT(*) AS v FROM payments WHERE status = 'Pending'").get().v,
      refundedTotal: db.prepare('SELECT COALESCE(SUM(refund_amount), 0) AS v FROM payments').get().v
    };

    return sendJson(res, 200, { summary, items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) });
  }

  const refundMatch = pathname.match(/^\/api\/master-admin\/payments\/(\d+)\/refund$/);
  if (refundMatch && method === 'POST') {
    if (!hasRolePermission(session.role, 'payments')) return sendJson(res, 403, { error: 'Insufficient role permissions.' });
    const id = Number(refundMatch[1]);
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
    if (!payment) return sendJson(res, 404, { error: 'Payment not found.' });
    if (payment.status !== 'Successful') return sendJson(res, 400, { error: 'Only successful payments can be refunded.' });
    const refundAmount = Math.min(payment.amount_inr, Math.max(1, Number(body.refund_amount) || payment.amount_inr));
    const refundReason = sanitizeStr(body.refund_reason || 'Requested by customer', 200);
    db.prepare("UPDATE payments SET status = 'Refunded', refund_amount = ?, refund_reason = ? WHERE id = ?").run(refundAmount, refundReason, id);
    writeAuditLog(db, {
      actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email, companyId: payment.company_id,
      action: 'PAYMENT_REFUNDED', resourceType: 'payments', resourceId: payment.receipt_number,
      details: `Refunded ₹${refundAmount} (${refundReason})`, ip
    });
    return sendJson(res, 200, { ok: true, refund_amount: refundAmount });
  }

  // -------------------------------------------------------------------------
  // REPORTS (6 report types + date filters)
  // -------------------------------------------------------------------------
  if (pathname === '/api/master-admin/reports' && method === 'GET') {
    const type = sanitizeStr(urlObj.searchParams.get('type') || 'company_registrations', 50);
    const from = sanitizeStr(urlObj.searchParams.get('from') || '', 20);
    const to = sanitizeStr(urlObj.searchParams.get('to') || '', 20);

    const dateClause = (col) => {
      const clauses = [];
      const params = [];
      if (from) { clauses.push(`date(${col}) >= date(?)`); params.push(from); }
      if (to) { clauses.push(`date(${col}) <= date(?)`); params.push(to); }
      return { sql: clauses.length ? `AND ${clauses.join(' AND ')}` : '', params };
    };

    if (type === 'company_registrations') {
      const df = dateClause('created_at');
      const rows = db.prepare(`
        SELECT company_code, company_name, owner_name, email_address, subscription_plan, account_status, date(created_at) AS registered_on
        FROM companies WHERE 1=1 ${df.sql} ORDER BY id DESC
      `).all(...df.params);
      return sendJson(res, 200, {
        title: 'Company Registrations Report',
        columns: ['Company ID', 'Company Name', 'Owner', 'Email', 'Plan', 'Status', 'Registered On'],
        rows: rows.map(r => [r.company_code, r.company_name, r.owner_name, r.email_address, r.subscription_plan, r.account_status, r.registered_on])
      });
    }

    if (type === 'active_companies') {
      const df = dateClause('subscription_start_date');
      const rows = db.prepare(`
        SELECT company_code, company_name, owner_name, subscription_plan, subscription_start_date, subscription_expiry_date, bookings_count
        FROM companies WHERE account_status = 'Active' ${df.sql} ORDER BY bookings_count DESC
      `).all(...df.params);
      return sendJson(res, 200, {
        title: 'Active Companies Report',
        columns: ['Company ID', 'Company Name', 'Owner', 'Plan', 'Start Date', 'Expiry Date', 'Total Bookings'],
        rows: rows.map(r => [r.company_code, r.company_name, r.owner_name, r.subscription_plan, r.subscription_start_date, r.subscription_expiry_date, r.bookings_count])
      });
    }

    if (type === 'monthly_revenue') {
      const df = dateClause('p.paid_at');
      const rows = db.prepare(`
        SELECT strftime('%Y-%m', p.paid_at) AS billing_month, COUNT(*) AS tx_count,
               SUM(CASE WHEN p.status='Successful' THEN p.amount_inr ELSE 0 END) AS gross_inr,
               SUM(p.refund_amount) AS refunded_inr,
               SUM(CASE WHEN p.status IN ('Successful','Refunded') THEN p.amount_inr - p.refund_amount ELSE 0 END) AS net_inr
        FROM payments p WHERE 1=1 ${df.sql}
        GROUP BY strftime('%Y-%m', p.paid_at)
        ORDER BY billing_month DESC
      `).all(...df.params);
      return sendJson(res, 200, {
        title: 'Monthly Revenue Report',
        columns: ['Month', 'Transactions', 'Gross Revenue (INR)', 'Refunded (INR)', 'Net Revenue (INR)'],
        rows: rows.map(r => [r.billing_month, r.tx_count, r.gross_inr, r.refunded_inr, r.net_inr])
      });
    }

    if (type === 'subscription_renewals') {
      const df = dateClause('s.expiry_date');
      const rows = db.prepare(`
        SELECT c.company_code, c.company_name, s.plan_name, s.billing_cycle, s.amount_inr, s.start_date, s.expiry_date, s.status
        FROM subscriptions s JOIN companies c ON c.id = s.company_id
        WHERE 1=1 ${df.sql} ORDER BY s.expiry_date ASC
      `).all(...df.params);
      return sendJson(res, 200, {
        title: 'Subscription Renewals Report',
        columns: ['Company ID', 'Company Name', 'Plan', 'Cycle', 'Amount (INR)', 'Start Date', 'Expiry Date', 'Status'],
        rows: rows.map(r => [r.company_code, r.company_name, r.plan_name, r.billing_cycle, r.amount_inr, r.start_date, r.expiry_date, r.status])
      });
    }

    if (type === 'user_growth') {
      const df = dateClause('u.created_at');
      const rows = db.prepare(`
        SELECT c.company_code, c.company_name, u.name, u.email, u.role, u.status, date(u.created_at) AS joined_on
        FROM users u JOIN companies c ON c.id = u.company_id
        WHERE 1=1 ${df.sql} ORDER BY u.id DESC
      `).all(...df.params);
      return sendJson(res, 200, {
        title: 'User Growth Report',
        columns: ['Company ID', 'Company Name', 'User Name', 'Email', 'Role', 'Status', 'Joined On'],
        rows: rows.map(r => [r.company_code, r.company_name, r.name, r.email, r.role, r.status, r.joined_on])
      });
    }

    if (type === 'cloud_storage_monthly') {
      const report = getStorageUsageReport(db, { granularity: 'monthly', companyId: 'ALL', from, to });
      return sendJson(res, 200, report);
    }

    if (type === 'cloud_storage_yearly') {
      const report = getStorageUsageReport(db, { granularity: 'yearly', companyId: 'ALL', from, to });
      return sendJson(res, 200, report);
    }

    // booking_statistics
    const df = dateClause('b.booking_date');
    const rows = db.prepare(`
      SELECT c.company_code, c.company_name, c.subscription_plan, c.bookings_count AS platform_bookings,
             COUNT(b.id) AS recent_logged, COALESCE(SUM(b.amount_inr), 0) AS recent_gmv_inr
      FROM companies c
      LEFT JOIN company_bookings b ON b.company_id = c.id ${df.sql}
      GROUP BY c.id
      ORDER BY c.bookings_count DESC
    `).all(...df.params);
    return sendJson(res, 200, {
      title: 'Booking Statistics Report',
      columns: ['Company ID', 'Company Name', 'Plan', 'Platform-Wide Bookings', 'Period Sampled Bookings', 'Period GMV (INR)'],
      rows: rows.map(r => [r.company_code, r.company_name, r.subscription_plan, r.platform_bookings, r.recent_logged, r.recent_gmv_inr])
    });
  }

  // -------------------------------------------------------------------------
  // NOTIFICATIONS
  // -------------------------------------------------------------------------
  if (pathname === '/api/master-admin/notifications' && method === 'GET') {
    const { page, pageSize, offset, search } = parsePagination(urlObj);
    const where = search ? 'WHERE n.title LIKE ? OR n.message LIKE ? OR n.category LIKE ?' : '';
    const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`] : [];
    const total = db.prepare(`SELECT COUNT(*) AS cnt FROM notifications n ${where}`).get(...params).cnt;
    const items = db.prepare(`
      SELECT n.*, c.company_name
      FROM notifications n LEFT JOIN companies c ON c.id = n.company_id
      ${where} ORDER BY n.id DESC LIMIT ? OFFSET ?
    `).all(...params, pageSize, offset);
    const companiesList = db.prepare('SELECT id, company_name FROM companies ORDER BY company_name ASC').all();
    return sendJson(res, 200, { items, companiesList, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) });
  }

  if (pathname === '/api/master-admin/notifications' && method === 'POST') {
    if (!hasRolePermission(session.role, 'notifications')) return sendJson(res, 403, { error: 'Insufficient role permissions.' });
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    const companyId = body.company_id ? Number(body.company_id) : null;
    const title = sanitizeStr(body.title, 150);
    const message = sanitizeStr(body.message, 500);
    const category = sanitizeStr(body.category || 'System', 50);
    const channel = sanitizeStr(body.channel || 'In-App & Email', 50);
    if (!title || !message) return sendJson(res, 400, { error: 'Title and message are required.' });
    const info = db.prepare(`
      INSERT INTO notifications (company_id, title, message, category, channel, status)
      VALUES (?, ?, ?, ?, ?, 'Sent')
    `).run(companyId, title, message, category, channel);
    writeAuditLog(db, {
      actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email, companyId,
      action: 'NOTIFICATION_SENT', resourceType: 'notifications', resourceId: String(info.lastInsertRowid),
      details: `${category}: ${title}`, ip
    });
    return sendJson(res, 201, { id: Number(info.lastInsertRowid) });
  }

  const notifDeleteMatch = pathname.match(/^\/api\/master-admin\/notifications\/(\d+)$/);
  if (notifDeleteMatch && method === 'DELETE') {
    if (!hasRolePermission(session.role, 'notifications')) return sendJson(res, 403, { error: 'Insufficient role permissions.' });
    const id = Number(notifDeleteMatch[1]);
    const existing = db.prepare('SELECT id, company_id, title FROM notifications WHERE id = ?').get(id);
    if (!existing) return sendJson(res, 404, { error: 'Notification not found.' });
    db.prepare('DELETE FROM notifications WHERE id = ?').run(id);
    writeAuditLog(db, {
      actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email, companyId: existing.company_id,
      action: 'NOTIFICATION_DELETED', resourceType: 'notifications', resourceId: String(id),
      details: `Deleted notification: ${existing.title}`, ip
    });
    return sendJson(res, 200, { ok: true });
  }

  // -------------------------------------------------------------------------
  // SUPPORT TICKETS
  // -------------------------------------------------------------------------
  if (pathname === '/api/master-admin/tickets' && method === 'GET') {
    const { page, pageSize, offset, search } = parsePagination(urlObj);
    const statusFilter = sanitizeStr(urlObj.searchParams.get('status') || 'ALL', 40);
    const where = [];
    const params = [];
    if (search) {
      where.push('(t.ticket_number LIKE ? OR t.subject LIKE ? OR t.requester_email LIKE ? OR c.company_name LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }
    if (statusFilter !== 'ALL') {
      where.push('t.status = ?');
      params.push(statusFilter);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = db.prepare(`SELECT COUNT(*) AS cnt FROM support_tickets t JOIN companies c ON c.id = t.company_id ${whereSql}`).get(...params).cnt;
    const items = db.prepare(`
      SELECT t.*, c.company_code, c.company_name
      FROM support_tickets t JOIN companies c ON c.id = t.company_id
      ${whereSql} ORDER BY t.id DESC LIMIT ? OFFSET ?
    `).all(...params, pageSize, offset);
    const companiesList = db.prepare('SELECT id, company_name, email_address FROM companies ORDER BY company_name ASC').all();
    return sendJson(res, 200, { items, companiesList, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) });
  }

  if (pathname === '/api/master-admin/tickets' && method === 'POST') {
    if (!hasRolePermission(session.role, 'tickets')) return sendJson(res, 403, { error: 'Insufficient role permissions.' });
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    const companyId = Number(body.company_id);
    const requesterEmail = sanitizeStr(body.requester_email, 150).toLowerCase();
    const subject = sanitizeStr(body.subject, 160);
    const description = sanitizeStr(body.description, 800);
    const priority = ['Low', 'Medium', 'High', 'Urgent'].includes(body.priority) ? body.priority : 'Medium';
    if (!companyId || !isValidEmail(requesterEmail) || !subject) {
      return sendJson(res, 400, { error: 'Company, valid requester email, and subject are required.' });
    }
    const ticketNo = nextCode('support_tickets', 'ticket_number', 'TKT-2026', 100);
    const info = db.prepare(`
      INSERT INTO support_tickets (ticket_number, company_id, requester_email, subject, description, priority, status, assigned_to)
      VALUES (?, ?, ?, ?, ?, ?, 'Open', ?)
    `).run(ticketNo, companyId, requesterEmail, subject, description, priority, session.name);
    writeAuditLog(db, {
      actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email, companyId,
      action: 'TICKET_CREATED', resourceType: 'support_tickets', resourceId: ticketNo, details: subject, ip
    });
    return sendJson(res, 201, { id: Number(info.lastInsertRowid), ticket_number: ticketNo });
  }

  const ticketMatch = pathname.match(/^\/api\/master-admin\/tickets\/(\d+)$/);
  if (ticketMatch && method === 'PATCH') {
    if (!hasRolePermission(session.role, 'tickets')) return sendJson(res, 403, { error: 'Insufficient role permissions.' });
    const id = Number(ticketMatch[1]);
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    const existing = db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(id);
    if (!existing) return sendJson(res, 404, { error: 'Ticket not found.' });
    const status = ['Open', 'In Progress', 'Resolved', 'Closed'].includes(body.status) ? body.status : existing.status;
    const notes = sanitizeStr(body.resolution_notes ?? existing.resolution_notes, 800);
    const assignedTo = sanitizeStr(body.assigned_to || existing.assigned_to, 80);
    db.prepare("UPDATE support_tickets SET status = ?, resolution_notes = ?, assigned_to = ?, updated_at = datetime('now') WHERE id = ?").run(status, notes, assignedTo, id);
    writeAuditLog(db, {
      actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email, companyId: existing.company_id,
      action: 'TICKET_UPDATED', resourceType: 'support_tickets', resourceId: existing.ticket_number,
      details: `Status -> ${status}`, ip
    });
    return sendJson(res, 200, { ok: true });
  }

  // -------------------------------------------------------------------------
  // SETTINGS, BACKUP, AUDIT LOGS, LOGIN HISTORY & ADMIN RBAC
  // -------------------------------------------------------------------------
  if (pathname === '/api/master-admin/settings' && method === 'GET') {
    const rows = db.prepare('SELECT setting_key, setting_value FROM platform_settings').all();
    const settings = Object.fromEntries(rows.map(r => [r.setting_key, r.setting_value]));
    const admins = db.prepare('SELECT id, name, email, role, status, last_login_at, created_at FROM admins ORDER BY id ASC').all();
    return sendJson(res, 200, { settings, admins });
  }

  if (pathname === '/api/master-admin/settings' && method === 'PUT') {
    if (session.role !== 'super_admin') return sendJson(res, 403, { error: 'Only Super Admin can update platform settings.' });
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    const upsert = db.prepare("INSERT OR REPLACE INTO platform_settings (setting_key, setting_value, updated_at) VALUES (?, ?, datetime('now'))");
    const allowedKeys = [
      'platform_name', 'support_email', 'default_trial_days', 'default_trial_coupon', 'currency_symbol',
      'smtp_host', 'smtp_from', 'sms_provider', 'expiry_alert_days',
      'invoice_prefix', 'default_gst_percent', 'invoice_footer',
      'maintenance_mode', 'auto_backup_schedule'
    ];
    for (const k of allowedKeys) {
      if (body[k] !== undefined) upsert.run(k, sanitizeStr(body[k], 300));
    }
    writeAuditLog(db, {
      actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email,
      action: 'SETTINGS_UPDATED', resourceType: 'platform_settings', details: 'Updated platform configuration', ip
    });
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === '/api/master-admin/admins' && method === 'POST') {
    if (session.role !== 'super_admin') return sendJson(res, 403, { error: 'Only Super Admin can create admin accounts.' });
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    const name = sanitizeStr(body.name, 100);
    const email = sanitizeStr(body.email, 150).toLowerCase();
    const password = String(body.password || '');
    const role = ['super_admin', 'operations_admin', 'billing_admin', 'support_admin'].includes(body.role) ? body.role : 'operations_admin';
    if (!name || !isValidEmail(email) || password.length < 8) {
      return sendJson(res, 400, { error: 'Name, valid email, and password (min 8 chars) are required.' });
    }
    try {
      const info = db.prepare('INSERT INTO admins (name, email, password_hash, role, status) VALUES (?, ?, ?, ?, \'Active\')').run(name, email, hashPassword(password), role);
      writeAuditLog(db, {
        actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email,
        action: 'ADMIN_CREATED', resourceType: 'admins', resourceId: String(info.lastInsertRowid),
        details: `Created admin ${email} with role ${role}`, ip
      });
      return sendJson(res, 201, { id: Number(info.lastInsertRowid) });
    } catch (_) {
      return sendJson(res, 409, { error: 'Admin email already exists.' });
    }
  }

  if (pathname === '/api/master-admin/security-logs' && method === 'GET') {
    const { page, pageSize, offset, search } = parsePagination(urlObj);
    const whereA = search ? 'WHERE action LIKE ? OR actor_email LIKE ? OR details LIKE ?' : '';
    const paramsA = search ? [`%${search}%`, `%${search}%`, `%${search}%`] : [];
    const totalAudit = db.prepare(`SELECT COUNT(*) AS cnt FROM audit_logs ${whereA}`).get(...paramsA).cnt;
    const auditLogs = db.prepare(`SELECT * FROM audit_logs ${whereA} ORDER BY id DESC LIMIT ? OFFSET ?`).all(...paramsA, pageSize, offset);
    const loginHistory = db.prepare('SELECT * FROM login_history ORDER BY id DESC LIMIT 20').all();
    return sendJson(res, 200, {
      auditLogs,
      loginHistory,
      totalAudit,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalAudit / pageSize))
    });
  }

  if (pathname === '/api/master-admin/backup' && method === 'GET') {
    if (session.role !== 'super_admin') return sendJson(res, 403, { error: 'Only Super Admin can download backups.' });
    writeAuditLog(db, {
      actorType: 'master_admin', actorId: session.adminId, actorEmail: session.email,
      action: 'DATABASE_BACKUP_EXPORTED', resourceType: 'database', details: 'Downloaded full JSON snapshot (passwords excluded)', ip
    });
    const snapshot = {
      exportedAt: new Date().toISOString(),
      tables: {
        companies: db.prepare('SELECT * FROM companies').all(),
        users: db.prepare('SELECT id, company_id, name, email, mobile_number, role, status, last_login_at, created_at FROM users').all(),
        subscription_plans: db.prepare('SELECT * FROM subscription_plans').all(),
        subscriptions: db.prepare('SELECT * FROM subscriptions').all(),
        payments: db.prepare('SELECT * FROM payments').all(),
        invoices: db.prepare('SELECT * FROM invoices').all(),
        notifications: db.prepare('SELECT * FROM notifications').all(),
        support_tickets: db.prepare('SELECT * FROM support_tickets').all(),
        company_storage_files: db.prepare('SELECT * FROM company_storage_files').all(),
        company_storage_monthly_history: db.prepare('SELECT * FROM company_storage_monthly_history').all(),
        audit_logs: db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 200').all(),
        login_history: db.prepare('SELECT * FROM login_history ORDER BY id DESC LIMIT 200').all()
      }
    };
    return sendJson(res, 200, snapshot);
  }

  return sendJson(res, 404, { error: 'Master Admin endpoint not found.' });
}
