import express from 'express';
import { HttpJson } from '../helper/HttpJson';
import { WechatPayV2Helper } from '../helper/WechatPayV2Helper';
import { PaypalHelper } from '../helper/PaypalHelper';
import { ArkConfig, LimitConfig, PriceConfig } from '../config/AppConfig';
import { Auth } from '../logic_realize/Auth';
import { Account } from '../logic_realize/Account';
import { Generation } from '../logic_realize/Generation';
import { Payment } from '../logic_realize/Payment';
import type { Lang, PackView, PublicConfigView } from '../../../shared/types';

const COOKIE = 'tu_sid';

// 网页控制台用的接口：登录态放 HttpOnly Cookie，其余上下文都由请求参数携带
export function webRoutes(app: express.Express): void {
  const session = (req: express.Request) => HttpJson.cookie(req, COOKIE);
  const me = (req: express.Request) => Auth.requireSession(session(req));
  const setSession = (res: express.Response, token: string) =>
    res.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${LimitConfig.SESSION_DAYS * 86400}`);
  const lang = (v: unknown): Lang => (v === 'en' ? 'en' : 'zh');

  app.get('/api/health', (_req, res) => { res.json({ ok: true, data: { status: 'ok' } }); });

  app.get('/api/config', HttpJson.wrap('web.config', (): PublicConfigView => ({
    priceStandardFen: PriceConfig.STANDARD_FEN,
    priceHdFen: PriceConfig.HD_FEN,
    priceExtraRefFen: PriceConfig.EXTRA_REF_FEN,
    freeTrial: PriceConfig.FREE_TRIAL_PER_IP,
    freeOnSignup: PriceConfig.FREE_ON_SIGNUP,
    packs: PriceConfig.PACKS.map((p): PackView => ({ ...p, creditFen: p.currency === 'USD' ? p.price * PriceConfig.USD_TO_FEN : p.price * 100 })),
    wechatPay: WechatPayV2Helper.isGzhConfigured(),
    paypal: PaypalHelper.isConfigured(),
    model: ArkConfig.MODEL_LABEL,
  })));

  app.post('/api/auth/email/start', HttpJson.wrap('auth.emailStart', async (req) => {
    await Auth.startEmail(req.body?.email, lang(req.body?.lang), HttpJson.clientIp(req));
    return { sent: true };
  }));
  app.post('/api/auth/email/verify', HttpJson.wrap('auth.emailVerify', (req, res) => {
    const r = Auth.verifyEmail(req.body?.email, req.body?.code);
    setSession(res, r.token);
    return Account.view(r.account);
  }));
  app.post('/api/auth/logout', HttpJson.wrap('auth.logout', (req, res) => {
    Auth.logout(session(req));
    res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
    return { done: true };
  }));

  app.get('/api/me', HttpJson.wrap('me.get', (req) => Account.view(me(req))));
  app.post('/api/me/rotate-key', HttpJson.wrap('me.rotateKey', (req) => Account.view(Account.rotateKey(me(req).id))));
  app.get('/api/me/images', HttpJson.wrap('me.images', (req) => Generation.list(me(req).id, Number(req.query.limit ?? 30))));
  // 控制台里直接试：用登录账号的额度
  app.post('/api/me/generate', express.json({ limit: '24mb' }), HttpJson.wrap('me.generate', (req) =>
    Generation.create({ account: me(req), ip: HttpJson.clientIp(req), source: 'web' }, req.body)));

  app.post('/api/pay/order', HttpJson.wrap('pay.order', (req) => Payment.createOrder(me(req).id, String(req.body?.pack ?? ''), String(req.body?.idempotencyKey ?? ''))));
  app.get('/api/cashier/order-status', HttpJson.wrap('pay.status', (req) => Payment.queryOrder(String(req.query.rid ?? ''))));
}
