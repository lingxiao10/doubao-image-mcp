import { AppError } from '../helper/AppError';
import { RateLimit } from '../helper/RateLimit';
import { LimitConfig, PriceConfig, SizeConfig } from '../config/AppConfig';
import type { AccountRow } from './AccountStruct';
import { ASPECTS, QUALITIES } from '../../../shared/types';
import type { Aspect, GenerateInput, GenerateResult, ImageView, PaidBy, Quality, QuotaView } from '../../../shared/types';

export interface CallerCtx { account: AccountRow | null; ip: string; source: string }

export interface GenerationRow {
  id: string;
  account_id: string | null;
  ip: string;
  source: string;
  prompt: string;
  aspect: Aspect;
  quality: Quality;
  width: number;
  height: number;
  ref_count: number;
  cost_fen: number;
  paid_by: PaidBy;
  status: 'pending' | 'done' | 'failed';
  error: string | null;
  file: string | null;
  created_at: number;
  finished_at: number | null;
}

export interface Plan { aspect: Aspect; quality: Quality; width: number; height: number; refs: string[]; priceFen: number }

// 生图骨架：唯一可写 generation 表的模块。
// 顺序：校验 → 定价 → 在一个事务里「判定谁付钱 + 预扣 + 落 pending 单」→ 调方舟 → 成功存图，失败退款
export class GenerationStruct {
  static async create(ctx: CallerCtx, input: GenerateInput): Promise<GenerateResult> {
    if (!RateLimit.allow('gen:' + ctx.ip, LimitConfig.GENERATE_PER_IP_MINUTE, 60000)) throw new AppError('TOO_MANY', 429, `Generation.create: ip=${ctx.ip}`);
    const plan = this.plan(input);
    const prompt = String(input.prompt).trim();
    const row = this._reserve(ctx, prompt, plan);
    const done = await this._run(row, plan.refs);
    return { ...this.view(done), ...this.quota(ctx) };
  }

  static plan(input: GenerateInput): Plan {
    const prompt = String(input?.prompt ?? '').trim();
    if (!prompt) throw new AppError('BAD_PROMPT', 400, 'Generation.plan: empty prompt');
    if (prompt.length > LimitConfig.PROMPT_MAX) throw new AppError('BAD_PROMPT', 400, `Generation.plan: prompt length=${prompt.length}`);
    const aspect = (input.aspect_ratio ?? '1:1') as Aspect;
    if (!ASPECTS.includes(aspect)) throw new AppError('BAD_ASPECT', 400, `Generation.plan: aspect_ratio=${input.aspect_ratio}`);
    const quality = (input.quality ?? 'standard') as Quality;
    if (!QUALITIES.includes(quality)) throw new AppError('BAD_QUALITY', 400, `Generation.plan: quality=${input.quality}`);
    const refs = this._validRefs(input.reference_images);
    const [width, height] = SizeConfig[quality][aspect];
    const extra = refs.length > 1 ? (refs.length - 1) * PriceConfig.EXTRA_REF_FEN : 0;
    return { aspect, quality, width, height, refs, priceFen: (quality === 'hd' ? PriceConfig.HD_FEN : PriceConfig.STANDARD_FEN) + extra };
  }

  static quota(ctx: CallerCtx): QuotaView & { freeLeft: number; balanceFen: number | null } {
    if (ctx.account) {
      const fresh = this._account(ctx.account.id);
      return { signedIn: true, freeLeft: fresh.free_left, balanceFen: fresh.balance_fen };
    }
    return { signedIn: false, freeLeft: Math.max(0, PriceConfig.FREE_TRIAL_PER_IP - this._trialUsed(ctx.ip)), balanceFen: null };
  }

  static list(accountId: string, limit: number): ImageView[] {
    if (!accountId) throw new AppError('AUTH_REQUIRED', 401, 'Generation.list: no account');
    const n = Math.min(Math.max(Number(limit) || 20, 1), LimitConfig.HISTORY_MAX);
    return this._listDone(accountId, n).map((r) => this.view(r));
  }

  static file(id: string): { abs: string; row: GenerationRow } {
    const row = this._load(id);
    if (!row || row.status !== 'done' || !row.file) throw new AppError('NOT_FOUND', 404, `Generation.file: id=${id}`);
    return { abs: this._abs(row.file), row };
  }

  static async preview(id: string): Promise<string | null> {
    if (!id) throw new AppError('BAD_PARAM', 400, 'Generation.preview: empty id');
    return this._preview(this.file(id).abs);
  }

  static view(r: GenerationRow): ImageView {
    return {
      id: r.id, url: this._url(r), page: this._page(r), prompt: r.prompt, width: r.width, height: r.height,
      quality: r.quality, costFen: r.cost_fen, paidBy: r.paid_by, createdAt: r.created_at,
    };
  }

  protected static _validRefs(_refs: unknown): string[] { throw new Error('Not implemented'); }
  protected static _reserve(_ctx: CallerCtx, _prompt: string, _plan: Plan): GenerationRow { throw new Error('Not implemented'); }
  protected static async _run(_row: GenerationRow, _refs: string[]): Promise<GenerationRow> { throw new Error('Not implemented'); }
  protected static _account(_id: string): AccountRow { throw new Error('Not implemented'); }
  protected static _trialUsed(_ip: string): number { throw new Error('Not implemented'); }
  protected static _listDone(_accountId: string, _n: number): GenerationRow[] { throw new Error('Not implemented'); }
  protected static _load(_id: string): GenerationRow | undefined { throw new Error('Not implemented'); }
  protected static _abs(_rel: string): string { throw new Error('Not implemented'); }
  protected static async _preview(_abs: string): Promise<string | null> { throw new Error('Not implemented'); }
  protected static _url(_r: GenerationRow): string { throw new Error('Not implemented'); }
  protected static _page(_r: GenerationRow): string { throw new Error('Not implemented'); }
}
