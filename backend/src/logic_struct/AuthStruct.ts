import { AppError } from '../helper/AppError';
import { Text } from '../helper/Text';
import { RateLimit } from '../helper/RateLimit';
import { LimitConfig } from '../config/AppConfig';
import { Account } from '../logic_realize/Account';
import type { AccountRow } from './AccountStruct';
import type { Lang } from '../../../shared/types';

// 邮箱验证码登录骨架：唯一可写 session / email_code 的模块
export class AuthStruct {
  static async startEmail(email: string, lang: Lang, ip: string): Promise<void> {
    if (!RateLimit.allow('email-code:' + ip, LimitConfig.EMAIL_CODE_PER_IP_HOUR, 3600000)) throw new AppError('TOO_MANY', 429, `Auth.startEmail: ip=${ip}`);
    const e = String(email ?? '').trim().toLowerCase();
    if (!Text.isEmail(e)) throw new AppError('BAD_EMAIL', 400, `Auth.startEmail: email=${email}`);
    if (this._recentCodes(e, 3600000) >= LimitConfig.EMAIL_CODE_PER_HOUR) throw new AppError('TOO_MANY', 429, `Auth.startEmail: email=${e}`);
    await this._mailCode(e, this._newCode(e), lang);
  }

  static verifyEmail(email: string, code: string): { token: string; account: AccountRow } {
    const e = String(email ?? '').trim().toLowerCase();
    if (!Text.isEmail(e)) throw new AppError('BAD_EMAIL', 400, `Auth.verifyEmail: email=${email}`);
    if (!Text.isCode6(String(code ?? ''))) throw new AppError('BAD_CODE', 400, 'Auth.verifyEmail: malformed code');
    if (!this._consumeCode(e, String(code))) throw new AppError('BAD_CODE', 400, `Auth.verifyEmail: email=${e}`);
    const account = Account.findOrCreateByEmail(e);
    return { token: this._newSession(account.id), account };
  }

  static accountOfSession(token: string | undefined): AccountRow | null {
    if (!token) return null;
    const id = this._sessionAccount(token);
    return id ? Account.byId(id) : null;
  }

  static requireSession(token: string | undefined): AccountRow {
    const row = this.accountOfSession(token);
    if (!row) throw new AppError('AUTH_REQUIRED', 401, 'Auth.requireSession');
    return row;
  }

  static logout(token: string | undefined): void {
    if (token) this._deleteSession(token);
  }

  protected static _recentCodes(_email: string, _withinMs: number): number { throw new Error('Not implemented'); }
  protected static _newCode(_email: string): string { throw new Error('Not implemented'); }
  protected static async _mailCode(_email: string, _code: string, _lang: Lang): Promise<void> { throw new Error('Not implemented'); }
  protected static _consumeCode(_email: string, _code: string): boolean { throw new Error('Not implemented'); }
  protected static _newSession(_accountId: string): string { throw new Error('Not implemented'); }
  protected static _sessionAccount(_token: string): string | null { throw new Error('Not implemented'); }
  protected static _deleteSession(_token: string): void { throw new Error('Not implemented'); }
}
