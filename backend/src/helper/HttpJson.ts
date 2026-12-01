import type express from 'express';
import { AppError } from './AppError';
import { Logger } from './Logger';

export type MsgOf = (req: express.Request, code: string) => string;

// HTTP 统一出口：成功 {ok:true,data}，失败 {ok:false,code,msg}，状态码照实给；catch 只在这里
// 给 AI 调用的接口传 msgOf，把 code 翻成可读说明（AI 读不到前端翻译表）
export class HttpJson {
  static wrap(where: string, fn: (req: express.Request, res: express.Response) => Promise<unknown> | unknown, msgOf?: MsgOf) {
    return async (req: express.Request, res: express.Response) => {
      try {
        const data = await fn(req, res);
        if (!res.headersSent) res.json({ ok: true, data });
      } catch (e) {
        const { code, http } = HttpJson.classify(where, e);
        if (!res.headersSent) res.status(http).json({ ok: false, code, msg: msgOf ? msgOf(req, code) : code });
      }
    };
  }

  static classify(where: string, e: unknown): { code: string; http: number } {
    const err = e instanceof AppError ? e : null;
    const code = err?.code ?? 'INTERNAL';
    const http = err?.http ?? 500;
    if (http >= 500) Logger.error(where, (e as Error)?.stack ?? String(e));
    else Logger.info(where, (e as Error).message);
    return { code, http };
  }

  static cookie(req: express.Request, name: string): string | undefined {
    const raw = req.headers.cookie ?? '';
    for (const part of raw.split(';')) {
      const i = part.indexOf('=');
      if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
    }
    return undefined;
  }

  // API key 可放 Authorization: Bearer、X-Api-Key 头，或 ?key= 查询参数（方便只能填 URL 的客户端）
  static apiKey(req: express.Request): string {
    const auth = String(req.headers.authorization ?? '');
    if (/^bearer\s+/i.test(auth)) return auth.replace(/^bearer\s+/i, '').trim();
    return String(req.headers['x-api-key'] ?? req.query.key ?? '').trim();
  }

  static clientIp(req: express.Request): string {
    // 只信 nginx 写入的 X-Real-IP；X-Forwarded-For 的第一个值客户端可以伪造
    return String(req.headers['x-real-ip'] ?? req.socket.remoteAddress ?? '127.0.0.1').trim();
  }
}
