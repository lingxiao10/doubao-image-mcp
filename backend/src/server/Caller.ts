import type express from 'express';
import { AppError } from '../helper/AppError';
import { HttpJson } from '../helper/HttpJson';
import { AppConfig, PriceConfig } from '../config/AppConfig';
import { t, langOf } from '../i18n/trans';
import type { TransKey } from '../i18n/trans';
import { Account } from '../logic_realize/Account';
import type { CallerCtx } from '../logic_struct/GenerationStruct';
import type { Lang } from '../../../shared/types';

// 从请求取调用方：带 key 就必须是有效 key（无效直接报错，不悄悄降级成免费试用）
export function callerOf(req: express.Request, source: string): CallerCtx {
  const key = HttpJson.apiKey(req);
  const account = key ? Account.byApiKey(key) : null;
  if (key && !account) throw new AppError('INVALID_KEY', 401, 'callerOf: unknown key');
  return { account, ip: HttpJson.clientIp(req), source: `${source} ${String(req.headers['user-agent'] ?? '').slice(0, 60)}`.trim() };
}

export function errParams(): Record<string, string | number> {
  return { signup: `${AppConfig.PUBLIC_BASE}/app`, mcp: `${AppConfig.PUBLIC_BASE}/mcp`, free: PriceConfig.FREE_ON_SIGNUP, trial: PriceConfig.FREE_TRIAL_PER_IP };
}

export function errMsg(lang: Lang, code: string): string {
  const key = `err.${code}` as TransKey;
  try { return t(lang, key, errParams()); } catch { return t(lang, 'err.INTERNAL'); }
}

export const apiMsg = (req: express.Request, code: string): string => errMsg(langOf(req.headers['accept-language']), code);
