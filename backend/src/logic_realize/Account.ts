import { db } from '../helper/Sqlite';
import { Ids } from '../helper/Ids';
import { PriceConfig } from '../config/AppConfig';
import { AccountStruct, AccountRow } from '../logic_struct/AccountStruct';

export class Account extends AccountStruct {
  static usageStats(d: import('../helper/Sqlite').DB, since: number, until: number, excluded: string[]) {
    return d.prepare(`SELECT count(*) registrations FROM account WHERE created_at >= ? AND created_at < ? AND id NOT IN (SELECT value FROM json_each(?))`).get(since, until, JSON.stringify(excluded));
  }

  static excludedIds(d: import('../helper/Sqlite').DB, timestamps: number[]): string[] {
    return d.prepare('SELECT id FROM account WHERE created_at IN (SELECT value FROM json_each(?))')
      .pluck().all(JSON.stringify(timestamps)) as string[];
  }

  protected static _byEmail(e: string): AccountRow | undefined {
    return db().prepare('SELECT * FROM account WHERE email = ?').get(e) as AccountRow | undefined;
  }
  protected static _byId(id: string): AccountRow | undefined {
    return db().prepare('SELECT * FROM account WHERE id = ?').get(id) as AccountRow | undefined;
  }
  protected static _byKey(k: string): AccountRow | undefined {
    return db().prepare('SELECT * FROM account WHERE api_key = ?').get(k) as AccountRow | undefined;
  }
  protected static _insert(e: string): AccountRow {
    const id = Ids.id('a');
    const now = Date.now();
    db().prepare('INSERT INTO account(id, email, api_key, free_left, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, e, Ids.apiKey(), PriceConfig.FREE_ON_SIGNUP, now, now);
    return this._byId(id)!;
  }
  protected static _setKey(id: string): void {
    db().prepare('UPDATE account SET api_key = ?, updated_at = ? WHERE id = ?').run(Ids.apiKey(), Date.now(), id);
  }
  protected static _useFree(id: string, ref: string): void {
    db().prepare('UPDATE account SET free_left = free_left - 1, updated_at = ? WHERE id = ? AND free_left > 0').run(Date.now(), id);
    this._ledger(id, 0, 'free', ref);
  }
  protected static _returnFree(id: string, ref: string): void {
    db().prepare('UPDATE account SET free_left = free_left + 1, updated_at = ? WHERE id = ?').run(Date.now(), id);
    this._ledger(id, 0, 'free_refund', ref);
  }
  protected static _addBalance(id: string, delta: number, reason: string, ref: string): void {
    db().prepare('UPDATE account SET balance_fen = balance_fen + ?, updated_at = ? WHERE id = ?').run(delta, Date.now(), id);
    this._ledger(id, delta, reason, ref);
  }
  private static _ledger(id: string, delta: number, reason: string, ref: string): void {
    db().prepare('INSERT INTO ledger(account_id, delta_fen, reason, ref, created_at) VALUES (?, ?, ?, ?, ?)').run(id, delta, reason, ref, Date.now());
  }
}
