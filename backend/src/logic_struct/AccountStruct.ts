import { AppError } from '../helper/AppError';
import { Text } from '../helper/Text';
import type { MeView } from '../../../shared/types';

export interface AccountRow {
  id: string;
  email: string;
  api_key: string;
  balance_fen: number;
  free_left: number;
  lang: string;
  created_at: number;
  updated_at: number;
}

// 账号骨架：唯一可写 account / ledger 的模块。余额只经 reserve/refund/credit 三个入口变动，每次都记流水
export class AccountStruct {
  static findOrCreateByEmail(email: string): AccountRow {
    if (!Text.isEmail(email)) throw new AppError('BAD_EMAIL', 400, `Account.findOrCreateByEmail: email=${email}`);
    return this._byEmail(email) ?? this._insert(email);
  }

  static byId(id: string): AccountRow | null {
    if (!id) throw new AppError('BAD_PARAM', 400, 'Account.byId: empty id');
    return this._byId(id) ?? null;
  }

  static byApiKey(key: string): AccountRow | null {
    if (!key) return null;
    return this._byKey(key) ?? null;
  }

  static rotateKey(id: string): AccountRow {
    if (!this._byId(id)) throw new AppError('NOT_FOUND', 404, `Account.rotateKey: id=${id}`);
    this._setKey(id);
    return this._byId(id)!;
  }

  // 预扣：先用赠送张数，再扣余额；返回扣了什么。必须在调用方的事务里执行
  static reserve(id: string, priceFen: number, ref: string): 'free_account' | 'balance' {
    if (!Number.isInteger(priceFen) || priceFen <= 0) throw new AppError('BAD_PARAM', 400, `Account.reserve: priceFen=${priceFen}`);
    const row = this._byId(id);
    if (!row) throw new AppError('NOT_FOUND', 404, `Account.reserve: id=${id}`);
    if (row.free_left > 0) { this._useFree(id, ref); return 'free_account'; }
    if (row.balance_fen < priceFen) throw new AppError('INSUFFICIENT_BALANCE', 402, `Account.reserve: id=${id} balance=${row.balance_fen} price=${priceFen}`);
    this._addBalance(id, -priceFen, 'generate', ref);
    return 'balance';
  }

  static refund(id: string, paidBy: 'free_account' | 'balance', priceFen: number, ref: string): void {
    if (paidBy === 'free_account') this._returnFree(id, ref);
    else this._addBalance(id, priceFen, 'refund', ref);
  }

  static credit(id: string, fen: number, ref: string): void {
    if (!Number.isInteger(fen) || fen <= 0) throw new AppError('BAD_PARAM', 400, `Account.credit: fen=${fen}`);
    if (!this._byId(id)) throw new AppError('NOT_FOUND', 404, `Account.credit: id=${id}`);
    this._addBalance(id, fen, 'topup', ref);
  }

  static view(row: AccountRow): MeView {
    return { id: row.id, email: row.email, apiKey: row.api_key, balanceFen: row.balance_fen, freeLeft: row.free_left, createdAt: row.created_at };
  }

  protected static _byEmail(_e: string): AccountRow | undefined { throw new Error('Not implemented'); }
  protected static _byId(_id: string): AccountRow | undefined { throw new Error('Not implemented'); }
  protected static _byKey(_k: string): AccountRow | undefined { throw new Error('Not implemented'); }
  protected static _insert(_e: string): AccountRow { throw new Error('Not implemented'); }
  protected static _setKey(_id: string): void { throw new Error('Not implemented'); }
  protected static _useFree(_id: string, _ref: string): void { throw new Error('Not implemented'); }
  protected static _returnFree(_id: string, _ref: string): void { throw new Error('Not implemented'); }
  protected static _addBalance(_id: string, _delta: number, _reason: string, _ref: string): void { throw new Error('Not implemented'); }
}
