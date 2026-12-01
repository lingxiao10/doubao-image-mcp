import type { Envelope, GenerateInput, GenerateResult, ImageView, MeView, OrderStatus, OrderView, PackId, PublicConfigView } from '../../../shared/types';

// 唯一的后端调用出口：只做 HTTP 与信封解析，不写业务判断
export class ApiError extends Error {
  constructor(public code: string, public http: number) {
    super(code);
  }
}

async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('NETWORK', 0);
  }
  const env = (await res.json().catch(() => null)) as Envelope<T> | null;
  if (!env) throw new ApiError('INTERNAL', res.status);
  if (!env.ok) throw new ApiError(env.code, res.status);
  return env.data;
}

export const Api = {
  config: () => call<PublicConfigView>('GET', '/api/config'),
  me: () => call<MeView>('GET', '/api/me'),
  emailStart: (email: string, lang: string) => call<{ sent: boolean }>('POST', '/api/auth/email/start', { email, lang }),
  emailVerify: (email: string, code: string) => call<MeView>('POST', '/api/auth/email/verify', { email, code }),
  logout: () => call<{ done: boolean }>('POST', '/api/auth/logout', {}),
  rotateKey: () => call<MeView>('POST', '/api/me/rotate-key', {}),
  images: (limit: number) => call<ImageView[]>('GET', `/api/me/images?limit=${limit}`),
  generate: (input: GenerateInput) => call<GenerateResult>('POST', '/api/me/generate', input),
  payOrder: (pack: PackId, idempotencyKey: string) => call<OrderView>('POST', '/api/pay/order', { pack, idempotencyKey }),
  orderStatus: (rid: string) => call<{ rid: string; status: OrderStatus }>('GET', `/api/cashier/order-status?rid=${encodeURIComponent(rid)}`),
};
