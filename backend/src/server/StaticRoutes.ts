import express from 'express';
import path from 'node:path';
import { AppConfig } from '../config/AppConfig';
import { AppError } from '../helper/AppError';
import { Text } from '../helper/Text';
import { t, langOf } from '../i18n/trans';
import { Generation } from '../logic_realize/Generation';

// 生成图（原图 + 分享页）与前端构建产物
export function staticRoutes(app: express.Express): void {
  const dist = AppConfig.FRONTEND_DIST;

  app.get(/^\/i\/([A-Za-z0-9_-]{8,40})\.(jpeg|jpg|png)$/, (req, res) => {
    try {
      const { abs } = Generation.file(String(req.params[0]));
      res.set('Cache-Control', 'public, max-age=31536000, immutable').set('X-Robots-Tag', 'noindex').sendFile(abs);
    } catch (e) {
      res.status(e instanceof AppError ? e.http : 500).end();
    }
  });

  // 分享页：不收录（用户内容），带原图下载
  app.get(/^\/i\/([A-Za-z0-9_-]{8,40})$/, (req, res) => {
    const l = langOf(req.headers['accept-language']);
    try {
      const { row } = Generation.file(String(req.params[0]));
      const v = Generation.view(row);
      const title = t(l, 'page.share.title');
      res.set('X-Robots-Tag', 'noindex').type('html').send(`<!DOCTYPE html><html lang="${l}" data-theme="light"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${Text.escape(title)}</title>
<meta property="og:image" content="${v.url}"><meta property="og:title" content="${Text.escape(Text.cut(v.prompt, 60))}">
<link rel="stylesheet" href="/theme-light.css"><link rel="stylesheet" href="/theme-dark.css"><link rel="stylesheet" href="/page.css"><script src="/theme-boot.js"></script></head>
<body class="srv"><main class="srv-card share"><img class="share-img" src="${v.url}" alt="${Text.escape(Text.cut(v.prompt, 120))}" width="${v.width}" height="${v.height}">
<p class="srv-text">${Text.escape(v.prompt)}</p><p><a class="srv-link" href="${v.url}" download>${Text.escape(t(l, 'page.share.download'))}</a> · ${v.width}×${v.height}</p>
<p class="srv-text small"><a class="srv-link" href="/">${Text.escape(t(l, 'page.share.made'))}</a></p></main></body></html>`);
    } catch (e) {
      res.status(e instanceof AppError ? e.http : 500).type('text/plain').send('not found');
    }
  });

  const page = (file: string) => (_req: express.Request, res: express.Response) => {
    res.set('Cache-Control', 'no-cache').sendFile(path.join(dist, file));
  };
  app.get('/app', page('app.html'));
  app.get('/connect.md', (_req, res) => { res.type('text/markdown; charset=utf-8').set('Cache-Control', 'public, max-age=600').sendFile(path.join(AppConfig.ROOT, 'connect.md')); });
  app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '365d' }));
  app.use(express.static(dist, { index: 'index.html', maxAge: '10m', extensions: ['html'] }));
}
