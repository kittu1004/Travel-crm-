import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), 'master-admin-server', 'data');
const DB_PATH = process.env.MASTER_ADMIN_DB_PATH
  ? path.resolve(process.env.MASTER_ADMIN_DB_PATH)
  : path.join(DEFAULT_DATA_DIR, 'travel_crm_saas.sqlite');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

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
      data_size_bytes INTEGER NOT NULL DEFAULT 0,
      created_month TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS company_storage_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL,
      booking_ref TEXT NOT NULL DEFAULT '',
      file_key TEXT NOT NULL,
      content_hash TEXT NOT NULL DEFAULT '',
      file_name TEXT NOT NULL,
      file_category TEXT NOT NULL DEFAULT 'other',
      mime_type TEXT NOT NULL DEFAULT '',
      size_bytes INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'crm_sync',
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(company_id, file_key),
      FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS company_storage_monthly_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL,
      year_month TEXT NOT NULL,
      booking_data_bytes INTEGER NOT NULL DEFAULT 0,
      customer_data_bytes INTEGER NOT NULL DEFAULT 0,
      pdf_bytes INTEGER NOT NULL DEFAULT 0,
      document_bytes INTEGER NOT NULL DEFAULT 0,
      other_file_bytes INTEGER NOT NULL DEFAULT 0,
      total_storage_bytes INTEGER NOT NULL DEFAULT 0,
      new_storage_added_bytes INTEGER NOT NULL DEFAULT 0,
      new_bookings_count INTEGER NOT NULL DEFAULT 0,
      uploaded_files_count INTEGER NOT NULL DEFAULT 0,
      uploaded_pdfs_count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(company_id, year_month),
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
    CREATE INDEX IF NOT EXISTS idx_storage_files_company_booking ON company_storage_files(company_id, booking_ref);
    CREATE INDEX IF NOT EXISTS idx_storage_files_company_uploaded ON company_storage_files(company_id, uploaded_at);
    CREATE INDEX IF NOT EXISTS idx_storage_history_company_ym ON company_storage_monthly_history(company_id, year_month);
  `);

  // Non-breaking additive column migrations for pre-existing SQLite databases
  const ensureColumn = (table, column, definition) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
    if (!cols.includes(column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
    }
  };
  ensureColumn('companies', 'customers_count', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('companies', 'customer_data_bytes', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('companies', 'other_db_bytes', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('company_bookings', 'data_size_bytes', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('company_bookings', 'created_month', "TEXT NOT NULL DEFAULT ''");
}

export function getEnvMasterAdminConfig() {
  const email = (process.env.MASTER_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.MASTER_ADMIN_PASSWORD || '';
  if (email && password) {
    return { email, password };
  }
  return null;
}
