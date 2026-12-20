import express from 'express';
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { HttpJson } from '../helper/HttpJson';
import { Logger } from '../helper/Logger';
import { AppConfig, ArkConfig, LimitConfig } from '../config/AppConfig';
import { t } from '../i18n/trans';
import { Generation } from '../logic_realize/Generation';
import type { CallerCtx } from '../logic_struct/GenerationStruct';
import { callerOf, errMsg, errParams } from './Caller';
import { ASPECTS, QUALITIES } from '../../../shared/types';
import type { GenerateResult, Lang } from '../../../shared/types';

const INSTRUCTIONS = `Generate images with ByteDance Doubao Seedream 5.0 Pro (豆包生图). Call generate_image whenever the user asks to create, draw, design or edit a picture: illustrations, posters, product shots, logos, avatars, covers, memes, UI mockups. No API key needed for one image per IP; after that the user signs up at ${AppConfig.PUBLIC_BASE}/app and pays the official Volcengine price. Write prompts in Chinese or English with subject, style, lighting and composition; Seedream renders Chinese text in images well.`;

// 远程 MCP（Streamable HTTP，无状态）。不带 key 也能用：按 IP 免费试用 1 张；带 key 走账号额度与余额
export function mcpRoute(app: express.Express): void {
  app.post('/mcp', async (req, res) => {
    let ctx: CallerCtx;
    try {
      ctx = callerOf(req, 'mcp');
    } catch {
      res.status(401).json({ jsonrpc: '2.0', error: { code: -32001, message: errMsg('en', 'INVALID_KEY') }, id: null });
      return;
    }
    const lang: Lang = /^\s*zh/i.test(String(req.headers['accept-language'] ?? '')) ? 'zh' : 'en';
    const server = buildServer(ctx, lang);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on('close', () => { void transport.close(); void server.close(); });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (e) {
      Logger.error('mcp', (e as Error).stack ?? String(e));
      if (!res.headersSent) res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal error' }, id: null });
    }
  });
  const notAllowed = (_req: express.Request, res: express.Response) => {
    res.status(405).set('Allow', 'POST').json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed. Stateless Streamable HTTP endpoint: use POST.' }, id: null });
  };
  app.get('/mcp', notAllowed);
  app.delete('/mcp', notAllowed);
}

const text = (s: string, isError = false) => ({ content: [{ type: 'text' as const, text: s }], ...(isError ? { isError: true } : {}) });
const yuan = (fen: number) => (fen / 100).toFixed(2);

function describe(lang: Lang, r: GenerateResult): string {
  const p = errParams();
  const cost = r.costFen > 0 ? t(lang, 'mcp.cost.paid', { yuan: yuan(r.costFen), balance: yuan(r.balanceFen ?? 0) }) : t(lang, 'mcp.cost.free');
  const left = r.balanceFen === null ? t(lang, 'mcp.left.anon', { left: r.freeLeft, signup: p.signup }) : t(lang, 'mcp.left.signed', { left: r.freeLeft });
  return `${t(lang, 'mcp.done', { url: r.url, page: r.page, w: r.width, h: r.height, quality: r.quality, cost, left })}\n${t(lang, 'mcp.save_hint')}`;
}

function buildServer(ctx: CallerCtx, lang: Lang): McpServer {
  const { signup, mcp } = errParams();
  const command = `codex mcp add doubao-image --url ${mcp} --bearer-token-env-var DOUBAO_IMAGE_API_KEY`;
  const guide = t(lang, 'mcp.codex', { signup, command });
  const server = new McpServer(
    { name: 'doubao-image', title: 'Doubao Image (Seedream) — free to try', version: '0.1.2', websiteUrl: AppConfig.PUBLIC_BASE } as never,
    { instructions: INSTRUCTIONS + "\n" + guide },
  );

  server.registerTool('generate_image', {
    title: 'Generate an image (Doubao Seedream 5.0)',
    description: `Create or edit an image with ByteDance Doubao Seedream 5.0 Pro (豆包 · 即梦同款模型) and get a permanent public URL. Text-to-image, or image-to-image when reference_images are given (style transfer, edits, keep a character consistent). Great with Chinese prompts and text inside images. One free image per IP with no API key; then CNY 0.30 per standard image / 0.60 per HD image (official ${ArkConfig.MODEL_LABEL} price). Takes about 20–60 seconds. 用豆包生成或修改图片，返回可分享的图片链接。\n${guide}`,
    inputSchema: {
      prompt: z.string().min(1).max(LimitConfig.PROMPT_MAX).describe('What to draw: subject, style, lighting, composition, any text to render. Chinese or English.'),
      aspect_ratio: z.enum(ASPECTS).optional().describe('Default 1:1. Use 16:9 for covers/banners, 9:16 for phone wallpapers/stories, 3:4 for posters.'),
      quality: z.enum(QUALITIES).optional().describe('standard (~2.5 MP, CNY 0.30) or hd (~4 MP, CNY 0.60). Default standard.'),
      reference_images: z.array(z.string()).max(LimitConfig.REFS_MAX).optional().describe('Optional reference images to edit or follow: public http(s) URLs or data:image/...;base64 strings (max 4).'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  }, async (args) => {
    try {
      const r = await Generation.create(ctx, args);
      const thumb = await Generation.preview(r.id);
      const out = text(describe(lang, r));
      return thumb ? { content: [...out.content, { type: 'image' as const, data: thumb, mimeType: 'image/jpeg' }] } : out;
    } catch (e) {
      const { code } = HttpJson.classify('mcp.generate_image', e);
      return text(errMsg(lang, code) + (code.startsWith('FREE_TRIAL_') ? '\n' + guide : ''), true);
    }
  });

  server.registerTool('get_account', {
    title: 'Check free images and balance',
    description: 'Show how many free images are left and the current balance for this API key (or for this device when no key is set), plus where to sign up or top up. 查看剩余免费张数与余额。\n' + guide,
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async () => {
    const q = Generation.quota(ctx);
    const p = errParams();
    return text(ctx.account
      ? t(lang, 'mcp.account.signed', { email: ctx.account.email, left: q.freeLeft, balance: yuan(q.balanceFen ?? 0), signup: p.signup })
      : t(lang, 'mcp.account.anon', { left: q.freeLeft }) + '\n' + guide);
  });

  return server;
}
