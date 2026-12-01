import { db, DB } from '../helper/Sqlite';
import { Logger } from '../helper/Logger';

// 表结构唯一出处：版本号 + 递增迁移（PRAGMA user_version），只增不改
const STEPS: Array<(d: DB) => void> = [
  (d) => d.exec(`
    CREATE TABLE IF NOT EXISTS account(
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      api_key TEXT NOT NULL UNIQUE,
      balance_fen INTEGER NOT NULL DEFAULT 0,
      free_left INTEGER NOT NULL DEFAULT 0,
      lang TEXT NOT NULL DEFAULT 'zh',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS session(
      id TEXT PRIMARY KEY,
      account_id TEXT NOT NULL REFERENCES account(id),
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_session_account ON session(account_id);
    CREATE TABLE IF NOT EXISTS email_code(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      used INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_email_code_email ON email_code(email, created_at);
    CREATE TABLE IF NOT EXISTS generation(
      id TEXT PRIMARY KEY,
      account_id TEXT REFERENCES account(id),
      ip TEXT NOT NULL,
      source TEXT NOT NULL,
      prompt TEXT NOT NULL,
      aspect TEXT NOT NULL,
      quality TEXT NOT NULL,
      width INTEGER NOT NULL,
      height INTEGER NOT NULL,
      ref_count INTEGER NOT NULL DEFAULT 0,
      cost_fen INTEGER NOT NULL,
      paid_by TEXT NOT NULL,
      status TEXT NOT NULL,
      error TEXT,
      file TEXT,
      created_at INTEGER NOT NULL,
      finished_at INTEGER);
    CREATE INDEX IF NOT EXISTS idx_generation_account ON generation(account_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_generation_ip ON generation(ip, paid_by, status);
    CREATE INDEX IF NOT EXISTS idx_generation_trial_day ON generation(paid_by, created_at);
    CREATE TABLE IF NOT EXISTS payment_order(
      aid INTEGER PRIMARY KEY AUTOINCREMENT,
      rid TEXT NOT NULL UNIQUE,
      out_trade_no TEXT NOT NULL UNIQUE,
      account_id TEXT NOT NULL REFERENCES account(id),
      channel TEXT NOT NULL,
      pack_id TEXT NOT NULL,
      amount_minor INTEGER NOT NULL,
      currency TEXT NOT NULL,
      credit_fen INTEGER NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      channel_order_no TEXT,
      paypal_approve_url TEXT,
      idempotency_key TEXT NOT NULL,
      paid_at INTEGER,
      created_at INTEGER NOT NULL,
      UNIQUE(account_id, idempotency_key));
    CREATE INDEX IF NOT EXISTS idx_order_account ON payment_order(account_id, created_at);
    CREATE TABLE IF NOT EXISTS ledger(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id TEXT NOT NULL REFERENCES account(id),
      delta_fen INTEGER NOT NULL,
      reason TEXT NOT NULL,
      ref TEXT NOT NULL,
      created_at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_ledger_account ON ledger(account_id, created_at);
  `),
];

export class Migrations {
  static up(): void {
    const d = db();
    const current = d.pragma('user_version', { simple: true }) as number;
    for (let v = current; v < STEPS.length; v++) {
      d.transaction(() => {
        STEPS[v](d);
        d.pragma(`user_version = ${v + 1}`);
      })();
      Logger.info('Migrations', `migrated to v${v + 1}`);
    }
  }
}
