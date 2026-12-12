import { db, tx } from '../helper/Sqlite';
import { Ids } from '../helper/Ids';
import { Logger } from '../helper/Logger';
import { AppError } from '../helper/AppError';
import { ArkImage } from '../helper/ArkImage';
import { ImageStore } from '../helper/ImageStore';
import { Thumb } from '../helper/Thumb';
import { AppConfig, LimitConfig, PriceConfig } from '../config/AppConfig';
import { Account } from './Account';
import { GenerationStruct, CallerCtx, GenerationRow, Plan } from '../logic_struct/GenerationStruct';
import type { AccountRow } from '../logic_struct/AccountStruct';
import type { PaidBy } from '../../../shared/types';

const DAY = 86400000;

export class Generation extends GenerationStruct {
  static usageStats(d: import('../helper/Sqlite').DB, since: number, until: number, excluded: string[], ips: string[]) {
    return d.prepare(`WITH activity AS (SELECT account_id uid, created_at, source, ip FROM generation
        WHERE created_at >= ? AND created_at < ? AND status='done'
          AND (account_id IS NULL OR account_id NOT IN (SELECT value FROM json_each(?)))
          AND ip NOT IN (SELECT value FROM json_each(?)))
      SELECT count(*) actions, count(DISTINCT uid) active,
        (SELECT count(*) FROM (SELECT uid FROM activity WHERE uid IS NOT NULL GROUP BY uid
          HAVING count(DISTINCT date(created_at/1000,'unixepoch','+8 hours')) > 1)) returningUsers,
        count(CASE WHEN source='mcp' OR source LIKE 'mcp %' THEN 1 END) calls,
        count(DISTINCT CASE WHEN source='mcp' OR source LIKE 'mcp %' THEN ip END) mcpIps
      FROM activity`).get(since, until, JSON.stringify(excluded), JSON.stringify(ips));
  }

  // 参考图：公网 http(s) 地址或 data:image/...;base64，最多 4 张
  protected static _validRefs(refs: unknown): string[] {
    if (refs === undefined || refs === null) return [];
    if (!Array.isArray(refs)) throw new AppError('BAD_REFERENCE', 400, 'Generation._validRefs: not an array');
    if (refs.length > LimitConfig.REFS_MAX) throw new AppError('BAD_REFERENCE', 400, `Generation._validRefs: count=${refs.length}`);
    for (const r of refs) {
      const s = String(r ?? '');
      const ok = /^https?:\/\/[^\s]{4,2000}$/i.test(s) || (/^data:image\/(png|jpe?g|webp|bmp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s) && s.length <= LimitConfig.REF_DATA_URL_MAX);
      if (!ok) throw new AppError('BAD_REFERENCE', 400, `Generation._validRefs: ${s.slice(0, 60)}`);
    }
    return refs.map(String);
  }

  // 同步事务：判定付费方式 + 预扣 + 插入 pending 行，并发请求不会多花免费额度
  protected static _reserve(ctx: CallerCtx, prompt: string, plan: Plan): GenerationRow {
    const id = Ids.token(12);
    const now = Date.now();
    return tx(() => {
      let paidBy: PaidBy;
      if (ctx.account) {
        paidBy = Account.reserve(ctx.account.id, plan.priceFen, id);
      } else {
        if (this._trialUsed(ctx.ip) >= PriceConfig.FREE_TRIAL_PER_IP) throw new AppError('FREE_TRIAL_USED', 401, `Generation._reserve: ip=${ctx.ip}`);
        if (this._trialToday() >= PriceConfig.FREE_TRIAL_DAILY_CAP) throw new AppError('FREE_TRIAL_BUSY', 401, 'Generation._reserve: daily cap');
        paidBy = 'free_trial';
      }
      const cost = paidBy === 'balance' ? plan.priceFen : 0;
      db().prepare(
        `INSERT INTO generation(id, account_id, ip, source, prompt, aspect, quality, width, height, ref_count, cost_fen, paid_by, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
      ).run(id, ctx.account?.id ?? null, ctx.ip, ctx.source.slice(0, 80), prompt, plan.aspect, plan.quality, plan.width, plan.height, plan.refs.length, cost, paidBy, now);
      return this._load(id)!;
    });
  }

  protected static async _run(row: GenerationRow, refs: string[]): Promise<GenerationRow> {
    try {
      const r = await ArkImage.generate(row.prompt, row.width, row.height, refs);
      const file = ImageStore.save(row.id, r.format, r.bytes, row.created_at);
      db().prepare("UPDATE generation SET status = 'done', file = ?, width = ?, height = ?, finished_at = ? WHERE id = ?")
        .run(file, r.width, r.height, Date.now(), row.id);
      return this._load(row.id)!;
    } catch (e) {
      const msg = (e as Error).message;
      Logger.warn('Generation._run', `id=${row.id} ${msg}`);
      tx(() => {
        db().prepare("UPDATE generation SET status = 'failed', error = ?, finished_at = ? WHERE id = ?").run(msg.slice(0, 500), Date.now(), row.id);
        if (row.account_id && row.paid_by !== 'free_trial') Account.refund(row.account_id, row.paid_by, row.cost_fen, row.id);
      });
      if (msg.startsWith('ARK_REJECTED')) throw new AppError('CONTENT_REJECTED', 400, msg);
      if (msg.startsWith('ARK_FAIL') && /InvalidParameter|image/i.test(msg) && refs.length) throw new AppError('BAD_REFERENCE', 400, msg);
      throw new AppError('GENERATION_FAILED', 502, msg);
    }
  }

  protected static _account(id: string): AccountRow {
    const a = Account.byId(id);
    if (!a) throw new AppError('NOT_FOUND', 404, `Generation._account: id=${id}`);
    return a;
  }
  // 免费试用：同一 IP 累计（失败的不算）
  protected static _trialUsed(ip: string): number {
    return (db().prepare("SELECT COUNT(*) n FROM generation WHERE ip = ? AND paid_by = 'free_trial' AND status != 'failed'").get(ip) as { n: number }).n;
  }
  private static _trialToday(): number {
    return (db().prepare("SELECT COUNT(*) n FROM generation WHERE paid_by = 'free_trial' AND status != 'failed' AND created_at > ?").get(Date.now() - DAY) as { n: number }).n;
  }
  protected static _listDone(accountId: string, n: number): GenerationRow[] {
    return db().prepare("SELECT * FROM generation WHERE account_id = ? AND status = 'done' ORDER BY created_at DESC LIMIT ?").all(accountId, n) as GenerationRow[];
  }
  protected static _load(id: string): GenerationRow | undefined {
    return db().prepare('SELECT * FROM generation WHERE id = ?').get(id) as GenerationRow | undefined;
  }
  protected static _abs(rel: string): string {
    return ImageStore.absolute(rel);
  }
  protected static async _preview(abs: string): Promise<string | null> {
    return Thumb.jpegBase64(abs);
  }
  protected static _url(r: GenerationRow): string {
    return `${AppConfig.PUBLIC_BASE}/i/${r.id}.${r.file?.endsWith('.png') ? 'png' : 'jpeg'}`;
  }
  protected static _page(r: GenerationRow): string {
    return `${AppConfig.PUBLIC_BASE}/i/${r.id}`;
  }
}
