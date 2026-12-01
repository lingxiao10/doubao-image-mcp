import { ArkConfig } from '../config/AppConfig';
import { Credentials } from './Credentials';

export interface ArkResult { bytes: Buffer; width: number; height: number; format: string }

// 火山方舟生图接口：只做 HTTP 细节。审核拦截类错误抛 ARK_REJECTED，其余抛 ARK_FAIL
export class ArkImage {
  static apiKey(): string {
    return Credentials.env('TU_ARK_API_KEY', 'doubaoArk', 'AppConfig.DOUBAO.API_KEY');
  }

  static isConfigured(): boolean {
    return Boolean(this.apiKey());
  }

  static async generate(prompt: string, width: number, height: number, refs: string[]): Promise<ArkResult> {
    const key = this.apiKey();
    if (!key) throw new Error('ARK_NOT_CONFIGURED');
    const body: Record<string, unknown> = {
      model: ArkConfig.MODEL, prompt, size: `${width}x${height}`, response_format: 'url', watermark: false,
    };
    if (refs.length) body.image = refs.length === 1 ? refs[0] : refs;
    const res = await this._fetch(ArkConfig.ENDPOINT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(ArkConfig.TIMEOUT_MS),
    });
    const data = (await res.json().catch(() => ({}))) as {
      data?: { url?: string; size?: string; output_format?: string; error?: { code?: string; message?: string } }[];
      error?: { code?: string; message?: string };
    };
    const err = data.error ?? data.data?.[0]?.error;
    if (err) throw new Error(`${/Sensitive|Risk|Moderation|Inappropriate|Policy/i.test(String(err.code)) ? 'ARK_REJECTED' : 'ARK_FAIL'}:${err.code}:${err.message ?? ''}`);
    const first = data.data?.[0];
    if (!res.ok || !first?.url) throw new Error(`ARK_FAIL:${res.status}:no image url`);
    const [w, h] = String(first.size ?? `${width}x${height}`).split('x').map(Number);
    const img = await this._fetch(first.url, { signal: AbortSignal.timeout(ArkConfig.DOWNLOAD_TIMEOUT_MS) });
    if (!img.ok) throw new Error(`ARK_FAIL:download ${img.status}`);
    return { bytes: Buffer.from(await img.arrayBuffer()), width: w || width, height: h || height, format: first.output_format ?? 'jpeg' };
  }

  // 连接级失败（fetch failed / 重置）重试一次；拿到了 HTTP 响应就不重试
  private static async _fetch(url: string, init: RequestInit): Promise<Response> {
    try {
      return await fetch(url, init);
    } catch (e) {
      if ((e as Error).name === 'TimeoutError') throw e;
      await new Promise((r) => setTimeout(r, 1500));
      return fetch(url, { ...init, signal: AbortSignal.timeout(ArkConfig.DOWNLOAD_TIMEOUT_MS) });
    }
  }
}
