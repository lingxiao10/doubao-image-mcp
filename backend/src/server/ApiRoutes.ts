import express from 'express';
import { HttpJson } from '../helper/HttpJson';
import { AppConfig, ArkConfig, PriceConfig } from '../config/AppConfig';
import { Generation } from '../logic_realize/Generation';
import { callerOf, apiMsg } from './Caller';
import type { Aspect, GenerateInput, Quality } from '../../../shared/types';

// 给 AI / 脚本直接调用的 HTTP 接口（不装任何东西，curl 就能用）
export function apiRoutes(app: express.Express): void {
  const big = express.json({ limit: '24mb' });

  app.post('/api/v1/images', big, HttpJson.wrap('api.images', (req) => Generation.create(callerOf(req, 'rest'), req.body as GenerateInput), apiMsg));

  app.get('/api/v1/account', HttpJson.wrap('api.account', (req) => Generation.quota(callerOf(req, 'rest')), apiMsg));

  app.get('/api/v1/pricing', HttpJson.wrap('api.pricing', () => ({
    model: ArkConfig.MODEL_LABEL,
    currency: 'CNY',
    standardFen: PriceConfig.STANDARD_FEN,
    hdFen: PriceConfig.HD_FEN,
    extraReferenceFen: PriceConfig.EXTRA_REF_FEN,
    freeTrialPerDevice: PriceConfig.FREE_TRIAL_PER_IP,
    freeOnSignup: PriceConfig.FREE_ON_SIGNUP,
    signup: `${AppConfig.PUBLIC_BASE}/app`,
  })));

  // OpenAI 兼容：POST /v1/images/generations，返回 {created, data:[{url}]}，错误 {error:{message,code}}
  app.post('/v1/images/generations', big, async (req, res) => {
    try {
      const b = req.body as { prompt?: string; size?: string; quality?: string; image?: string | string[] };
      const r = await Generation.create(callerOf(req, 'openai'), {
        prompt: String(b.prompt ?? ''),
        aspect_ratio: aspectOfSize(b.size),
        quality: (b.quality === 'hd' || b.quality === 'high' ? 'hd' : 'standard') as Quality,
        reference_images: b.image === undefined ? undefined : Array.isArray(b.image) ? b.image : [b.image],
      });
      res.json({ created: Math.floor(r.createdAt / 1000), data: [{ url: r.url, revised_prompt: r.prompt }] });
    } catch (e) {
      const { code, http } = HttpJson.classify('api.openai', e);
      res.status(http).json({ error: { message: apiMsg(req, code), type: 'invalid_request_error', code } });
    }
  });
}

// "1024x1024" / "1792x1024" 之类按宽高比就近映射到支持的比例
function aspectOfSize(size: string | undefined): Aspect {
  const m = /^(\d+)x(\d+)$/.exec(String(size ?? ''));
  if (!m) return '1:1';
  const r = Number(m[1]) / Number(m[2]);
  const table: [Aspect, number][] = [['1:1', 1], ['4:3', 4 / 3], ['3:4', 3 / 4], ['16:9', 16 / 9], ['9:16', 9 / 16], ['3:2', 1.5], ['2:3', 2 / 3], ['21:9', 21 / 9]];
  return table.reduce((best, cur) => (Math.abs(cur[1] - r) < Math.abs(best[1] - r) ? cur : best))[0];
}
