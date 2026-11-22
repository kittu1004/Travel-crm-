import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './security.mjs';

const DATA_DIR = path.resolve(process.cwd(), 'master-admin-server', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'travel_crm_saas.sqlite');

export const db = new DatabaseSync(DB_PATH);

export function initDatabase() {
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  // All 11 required SaaS tables + platform_settings + company_bookings (tenant-scoped)
  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'super_admin',
      status TEXT NOT NULL DEFAULT 'Active',
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS subscription_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      tier TEXT NOT NULL,
      price_monthly INTEGER NOT NULL DEFAULT 0,
      price_six_months INTEGER NOT NULL DEFAULT 0,
      price_yearly INTEGER NOT NULL DEFAULT 0,
      duration_days INTEGER NOT NULL DEFAULT 30,
      max_users INTEGER NOT NULL DEFAULT 5,
      max_vehicles INTEGER NOT NULL DEFAULT 25,
      features_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS companies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_code TEXT NOT NULL UNIQUE,
      company_name TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      mobile_number TEXT NOT NULL,
      email_address TEXT NOT NULL UNIQUE,
      address TEXT NOT NULL DEFAULT '',
      subscription_plan TEXT NOT NULL DEFAULT 'Free Trial',
      subscription_start_date TEXT NOT NULL,
      subscription_expiry_date TEXT NOT NULL,
      account_status TEXT NOT NULL DEFAULT 'Active',
      bookings_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      mobile_number TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Company Admin',
      status TEXT NOT NULL DEFAULT 'Active',
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL,
      plan_id INTEGER,
      plan_name TEXT NOT NULL,
      billing_cycle TEXT NOT NULL DEFAULT 'Monthly',
      amount_inr INTEGER NOT NULL DEFAULT 0,
      start_date TEXT NOT NULL,
      expiry_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Active',
      auto_renew INTEGER NOT NULL DEFAULT 1,
      coupon_code TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
      FOREIGN KEY (plan_id) REFERENCES subscription_plans(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      receipt_number TEXT NOT NULL UNIQUE,
      company_id INTEGER NOT NULL,
      subscription_id INTEGER,
      plan_name TEXT NOT NULL,
      amount_inr INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT 'UPI',
      transaction_ref TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Successful',
      refund_amount INTEGER NOT NULL DEFAULT 0,
      refund_reason TEXT NOT NULL DEFAULT '',
      paid_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
      FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      company_id INTEGER NOT NULL,
      payment_id INTEGER,
      subtotal_inr INTEGER NOT NULL DEFAULT 0,
      gst_inr INTEGER NOT NULL DEFAULT 0,
      total_inr INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Paid',
      issued_date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
      FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'System',
      channel TEXT NOT NULL DEFAULT 'In-App & Email',
      status TEXT NOT NULL DEFAULT 'Sent',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_number TEXT NOT NULL UNIQUE,
      company_id INTEGER NOT NULL,
      requester_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'Medium',
      status TEXT NOT NULL DEFAULT 'Open',
      assigned_to TEXT NOT NULL DEFAULT 'Super Admin',
      resolution_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_type TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      actor_email TEXT NOT NULL,
      company_id INTEGER,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT NOT NULL DEFAULT '',
      details TEXT NOT NULL DEFAULT '',
      ip_address TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS login_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_type TEXT NOT NULL,
      actor_id INTEGER,
      email TEXT NOT NULL,
      status TEXT NOT NULL,
      failure_reason TEXT NOT NULL DEFAULT '',
      ip_address TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      setting_key TEXT PRIMARY KEY,
      setting_value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS company_bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL,
      booking_ref TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      route TEXT NOT NULL,
      amount_inr INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Completed',
      booking_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
    );

    -- Scaling indexes for 500+ travel companies and 2,500+ users
    CREATE INDEX IF NOT EXISTS idx_companies_status ON companies(account_status);
    CREATE INDEX IF NOT EXISTS idx_companies_expiry ON companies(subscription_expiry_date);
    CREATE INDEX IF NOT EXISTS idx_users_company ON users(company_id);
    CREATE INDEX IF NOT EXISTS idx_subscriptions_company ON subscriptions(company_id);
    CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status, expiry_date);
    CREATE INDEX IF NOT EXISTS idx_payments_company ON payments(company_id);
    CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status, paid_at);
    CREATE INDEX IF NOT EXISTS idx_invoices_company ON invoices(company_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_company ON notifications(company_id);
    CREATE INDEX IF NOT EXISTS idx_tickets_company ON support_tickets(company_id, status);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_login_created ON login_history(created_at);
    CREATE INDEX IF NOT EXISTS idx_bookings_company ON company_bookings(company_id, booking_date);
  `);

  seedInitialDataIfEmpty();
}

function addDaysIso(offsetDays) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
}

function seedInitialDataIfEmpty() {
  const planCount = db.prepare('SELECT COUNT(*) AS cnt FROM subscription_plans').get().cnt;
  if (planCount === 0) {
    const insertPlan = db.prepare(`
      INSERT INTO subscription_plans (code, name, tier, price_monthly, price_six_months, price_yearly, duration_days, max_users, max_vehicles, features_json, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    insertPlan.run('FREE_TRIAL', 'Free Trial', 'Free Trial', 0, 0, 0, 1, 2, 5, JSON.stringify([
      '1-Day Full SaaS Trial via Coupon Demo1day',
      'Up to 2 Team Users & 5 Vehicles',
      'Live Bookings, Leads & Tax Invoices'
    ]));
    insertPlan.run('STARTER', 'Starter Plan', 'Starter', 99, 599, 999, 30, 5, 25, JSON.stringify([
      'Up to 5 Users & 25 Fleet Vehicles',
      'Bookings, Leads, GST Tax Invoices & Payments',
      'PDF/Excel Financial Reports & Mobile App Sync'
    ]));
    insertPlan.run('STANDARD', 'Standard Plan', 'Standard', 499, 2699, 4999, 30, 15, 75, JSON.stringify([
      'Up to 15 Users & 75 Fleet Vehicles',
      'Multi-Branch Fleet Dispatch & Driver Ledger',
      'Automated GST Filing Exports & Priority Support'
    ]));
    insertPlan.run('PREMIUM', 'Premium Plan', 'Premium', 999, 5499, 9999, 30, 50, 300, JSON.stringify([
      'Up to 50 Users & 300 Fleet Vehicles',
      'Dedicated Company Tenant Isolation & Audit Logs',
      'Custom Branded Tax Invoices, API Access & 24x7 SLA'
    ]));
  }

  const companyCount = db.prepare('SELECT COUNT(*) AS cnt FROM companies').get().cnt;
  if (companyCount === 0) {
    const plansByName = Object.fromEntries(
      db.prepare('SELECT id, name, price_monthly FROM subscription_plans').all().map(p => [p.name, p])
    );
    const seedCompanies = [
      ['CMP-1001', 'Himalaya Travel Pvt. Ltd.', 'Rajesh Sharma', '9811223344', 'ops@himalayatravel.com', 'Connaught Place, New Delhi', 'Premium Plan', addDaysIso(-60), addDaysIso(305), 'Active', 412],
      ['CMP-1002', 'Blue Sky Holidays', 'Ananya Nair', '9845112233', 'billing@blueskyholidays.in', 'MG Road, Bengaluru, Karnataka', 'Standard Plan', addDaysIso(-45), addDaysIso(135), 'Active', 318],
      ['CMP-1003', 'Sunshine Tours', 'Vikram Patel', '9825334455', 'owner@sunshinetours.in', 'SG Highway, Ahmedabad, Gujarat', 'Free Trial', addDaysIso(-1), addDaysIso(1), 'Trial', 46],
      ['CMP-1004', 'Travel Mate India', 'Priya Deshmukh', '9820445566', 'desk@travelmateindia.com', 'Bandra West, Mumbai, Maharashtra', 'Standard Plan', addDaysIso(-80), addDaysIso(100), 'Active', 289],
      ['CMP-1005', 'Explore North Travels', 'Harpreet Singh', '9815556677', 'admin@explorenorth.in', 'Sector 17, Chandigarh', 'Premium Plan', addDaysIso(-120), addDaysIso(245), 'Active', 524],
      ['CMP-1006', 'Travel World Mobility', 'Suresh Reddy', '9849667788', 'fleet@travelworld.in', 'Hitech City, Hyderabad, Telangana', 'Starter Plan', addDaysIso(-27), addDaysIso(3), 'Active', 175],
      ['CMP-1007', 'Deccan Cabs & Logistics', 'Kiran Kumar', '9866778899', 'info@deccancabs.in', 'Jubilee Hills, Hyderabad, Telangana', 'Standard Plan', addDaysIso(-95), addDaysIso(-5), 'Expired', 204],
      ['CMP-1008', 'Royal Rajasthan Fleet', 'Mahendra Rathore', '9829889900', 'booking@royalrajasthan.in', 'MI Road, Jaipur, Rajasthan', 'Premium Plan', addDaysIso(-30), addDaysIso(335), 'Active', 392],
      ['CMP-1009', 'Coastal Express Cabs', 'Deepak Menon', '9847990011', 'ops@coastalexpress.in', 'Marine Drive, Kochi, Kerala', 'Starter Plan', addDaysIso(-25), addDaysIso(5), 'Active', 142],
      ['CMP-1010', 'Metro Link Chauffeurs', 'Neha Gupta', '9818001122', 'dispatch@metrolinkcabs.in', 'Cyber Hub, Gurugram, Haryana', 'Starter Plan', addDaysIso(-62), addDaysIso(-12), 'Expired', 118],
      ['CMP-1011', 'Emerald Valley Tours', 'Arjun Verma', '9831112233', 'care@emeraldvalley.in', 'Park Street, Kolkata, West Bengal', 'Free Trial', addDaysIso(0), addDaysIso(1), 'Trial', 29],
      ['CMP-1012', 'Apex Executive Cabs', 'Karthik Rao', '9840223344', 'admin@apexecabs.in', 'T Nagar, Chennai, Tamil Nadu', 'Premium Plan', addDaysIso(-15), addDaysIso(350), 'Active', 367]
    ];

    const insertCompany = db.prepare(`
      INSERT INTO companies (company_code, company_name, owner_name, mobile_number, email_address, address, subscription_plan, subscription_start_date, subscription_expiry_date, account_status, bookings_count, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertSub = db.prepare(`
      INSERT INTO subscriptions (company_id, plan_id, plan_name, billing_cycle, amount_inr, start_date, expiry_date, status, auto_renew, coupon_code)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertUser = db.prepare(`
      INSERT INTO users (company_id, name, email, mobile_number, password_hash, role, status, last_login_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', '-2 hours'))
    `);
    const insertPayment = db.prepare(`
      INSERT INTO payments (receipt_number, company_id, subscription_id, plan_name, amount_inr, payment_method, transaction_ref, status, refund_amount, refund_reason, paid_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertInvoice = db.prepare(`
      INSERT INTO invoices (invoice_number, company_id, payment_id, subtotal_inr, gst_inr, total_inr, status, issued_date, due_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertBooking = db.prepare(`
      INSERT INTO company_bookings (company_id, booking_ref, customer_name, route, amount_inr, status, booking_date)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    // Generate a random non-guessable hash for seeded tenant rows (no hardcoded usable password)
    const unclaimableTenantHash = hashPassword(Math.random().toString(36) + Date.now().toString(36));

    seedCompanies.forEach((c, idx) => {
      const createdOffset = -(seedCompanies.length - idx) * 12;
      const createdDate = addDaysIso(createdOffset) + ' 10:15:00';
      const info = insertCompany.run(...c, createdDate);
      const companyId = Number(info.lastInsertRowid);
      const plan = plansByName[c[6]] || plansByName['Starter Plan'];
      const subStatus = c[9] === 'Expired' ? 'Expired' : (c[9] === 'Trial' ? 'Trial' : 'Active');
      const cycle = c[6] === 'Free Trial' ? '1-Day Trial' : (c[6] === 'Premium Plan' ? 'Yearly' : (c[6] === 'Standard Plan' ? '6 Months' : 'Monthly'));
      const amount = c[6] === 'Free Trial' ? 0 : (c[6] === 'Premium Plan' ? 9999 : (c[6] === 'Standard Plan' ? 2699 : 99));

      const subInfo = insertSub.run(
        companyId,
        plan ? plan.id : null,
        c[6],
        cycle,
        amount,
        c[7],
        c[8],
        subStatus,
        subStatus === 'Active' ? 1 : 0,
        c[6] === 'Free Trial' ? 'Demo1day' : ''
      );
      const subId = Number(subInfo.lastInsertRowid);

      // Seed 2 users per company (Owner + Dispatcher/Manager)
      insertUser.run(companyId, c[2], c[4], c[3], unclaimableTenantHash, 'Company Owner', c[9] === 'Expired' ? 'Inactive' : 'Active');
      const domain = c[4].split('@')[1] || 'travelcrm.in';
      insertUser.run(companyId, `Manager (${c[1].split(' ')[0]})`, `manager${idx + 1}@${domain}`, `97000010${String(idx + 10)}`, unclaimableTenantHash, 'Fleet Manager', 'Active');

      // Seed Payments & Invoices for paid companies
      if (amount > 0) {
        const payStatus = idx === 6 ? 'Failed' : (idx === 9 ? 'Pending' : 'Successful');
        const methods = ['UPI', 'Razorpay Card', 'NetBanking', 'Corporate NEFT'];
        const paidAt = addDaysIso(-(idx * 4 + 1)) + ' 14:20:00';
        const receiptNo = `RCP-2026-${1001 + idx}`;
        const payInfo = insertPayment.run(
          receiptNo,
          companyId,
          subId,
          c[6],
          amount,
          methods[idx % methods.length],
          `TXN${20260000 + idx * 137}`,
          payStatus,
          0,
          '',
          paidAt
        );
        const payId = Number(payInfo.lastInsertRowid);
        const gst = Math.round(amount * 0.18);
        insertInvoice.run(
          `SAAS-INV-2026-${2001 + idx}`,
          companyId,
          payId,
          amount,
          gst,
          amount + gst,
          payStatus === 'Successful' ? 'Paid' : (payStatus === 'Pending' ? 'Unpaid' : 'Failed'),
          addDaysIso(-(idx * 4 + 1)),
          addDaysIso(-(idx * 4) + 7)
        );
      }

      // Seed representative bookings per company for tenant isolation & booking reports
      insertBooking.run(companyId, `BK-${companyId}-101`, 'Corporate Client A', 'Airport Transfer -> City Center', 2450 + idx * 150, 'Completed', addDaysIso(-(idx % 14)));
      insertBooking.run(companyId, `BK-${companyId}-102`, 'Executive Guest B', 'Outstation Round Trip', 6800 + idx * 250, 'Completed', addDaysIso(-(idx % 7)));
    });

    // Seed Notifications
    const insertNotif = db.prepare(`
      INSERT INTO notifications (company_id, title, message, category, channel, status, is_read, created_at)
      VALUES (?, ?, ?, ?, ?, 'Sent', ?, ?)
    `);
    insertNotif.run(3, 'New company registered: Sunshine Tours', 'Sunshine Tours activated 1-Day Free Trial using coupon Demo1day.', 'Registration', 'In-App', 0, addDaysIso(-1) + ' 11:24:00');
    insertNotif.run(2, 'Subscription renewed: Blue Sky Holidays (₹2,699)', 'Standard Plan renewed successfully for 6 months.', 'Billing', 'In-App & Email', 0, addDaysIso(-2) + ' 16:18:00');
    insertNotif.run(1, 'New user added: manager1@himalayatravel.com', 'Himalaya Travel Pvt. Ltd. added a new Fleet Manager user.', 'Users', 'In-App', 1, addDaysIso(-3) + ' 10:06:00');
    insertNotif.run(6, 'Subscription expiring: Travel World Mobility (in 3 days)', 'Automated expiry alert dispatched via Email & SMS.', 'Expiry Alert', 'Email & SMS', 0, addDaysIso(-1) + ' 09:30:00');
    insertNotif.run(9, 'Subscription expiring: Coastal Express Cabs (in 5 days)', 'Renewal reminder sent to ops@coastalexpress.in.', 'Expiry Alert', 'Email & SMS', 0, addDaysIso(0) + ' 08:45:00');

    // Seed Support Tickets
    const insertTicket = db.prepare(`
      INSERT INTO support_tickets (ticket_number, company_id, requester_email, subject, description, priority, status, assigned_to, resolution_notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertTicket.run('TKT-2026-101', 1, 'ops@himalayatravel.com', 'Custom GSTIN header on bulk PDF invoices', 'Requesting agency GSTIN and SAC 996412 display on monthly corporate billing batch.', 'High', 'Open', 'Super Admin', '');
    insertTicket.run('TKT-2026-102', 2, 'billing@blueskyholidays.in', 'Upgrade from Standard to Premium Plan', 'We are adding 20 new Innova Crysta vehicles next week and need higher fleet quota.', 'Medium', 'In Progress', 'Billing Team', 'Pro-rata upgrade quote shared.');
    insertTicket.run('TKT-2026-103', 6, 'fleet@travelworld.in', 'Renew subscription via Corporate NEFT', 'Please verify NEFT UTR and extend Starter Plan validity by 1 year.', 'High', 'Open', 'Billing Team', '');
    insertTicket.run('TKT-2026-104', 4, 'desk@travelmateindia.com', 'Android app driver roster sync latency', 'Driver status update took 30 seconds on 4G network.', 'Low', 'Resolved', 'Support Team', 'Confirmed resolved after app cache refresh.');

    // Seed Platform Settings
    const insertSetting = db.prepare('INSERT OR REPLACE INTO platform_settings (setting_key, setting_value) VALUES (?, ?)');
    const defaultSettings = {
      platform_name: 'Travel CRM SaaS',
      support_email: 'support@travelcrm.com',
      default_trial_days: '1',
      default_trial_coupon: 'Demo1day',
      currency_symbol: '₹',
      smtp_host: 'smtp.sendgrid.net',
      smtp_from: 'noreply@travelcrm.com',
      sms_provider: 'MSG91',
      expiry_alert_days: '7',
      invoice_prefix: 'SAAS-INV-2026',
      default_gst_percent: '18',
      invoice_footer: 'Thank you for partnering with Travel CRM SaaS Platform.',
      maintenance_mode: 'false',
      auto_backup_schedule: 'Daily 02:00 IST'
    };
    Object.entries(defaultSettings).forEach(([k, v]) => insertSetting.run(k, v));

    // Initial System Audit Log
    db.prepare(`
      INSERT INTO audit_logs (actor_type, actor_id, actor_email, company_id, action, resource_type, resource_id, details, ip_address)
      VALUES ('system', '0', 'system@travelcrm.com', NULL, 'PLATFORM_INITIALIZED', 'database', 'schema_v1', 'Initialized 11 SaaS tables with company_id tenant isolation indexes', '127.0.0.1')
    `).run();
  }
}

export function getEnvMasterAdminConfig() {
  const email = (process.env.MASTER_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.MASTER_ADMIN_PASSWORD || '';
  if (email && password) {
    return { email, password };
  }
  return null;
}
