// 构建前生成静态落地页（中英文）、llms.txt、robots、sitemap、skill.md：
// 文案唯一来源 landing/landing.json，页面是纯 HTML，搜索引擎和 AI 抓取不依赖 JS。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const BASE = 'https://tu.xfeixie.com';
const GITHUB = 'https://github.com/lingxiao10/doubao-image-mcp';
const PUB = path.join(ROOT, 'frontend', 'public');
const L = JSON.parse(readFileSync(path.join(ROOT, 'landing', 'landing.json'), 'utf8'));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const SNIP = {
  claude: `claude mcp add --transport http doubao-image ${BASE}/mcp`,
  curl: `curl -s ${BASE}/api/v1/images \\\n  -H 'Content-Type: application/json' \\\n  -d '{"prompt":"一只橘猫坐在月球上，宫崎骏风格","aspect_ratio":"16:9"}'`,
  json: `{\n  "mcpServers": {\n    "doubao-image": { "url": "${BASE}/mcp" }\n  }\n}`,
  codex: `# ~/.codex/config.toml\n[mcp_servers.doubao-image]\nurl = "${BASE}/mcp"`,
  openai: `from openai import OpenAI\nclient = OpenAI(base_url="${BASE}/v1", api_key="tu_...")\nimg = client.images.generate(prompt="赛博朋克风格的上海夜景", size="1792x1024")\nprint(img.data[0].url)`,
};
const code = (s) => `<pre><code>${esc(s)}</code></pre>`;

function page(c) {
  const ld = {
    '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: c.h1, applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Any', url: BASE + c.path, description: c.description,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'CNY', description: c.price_rows[0].join(': ') },
  };
  return `<!DOCTYPE html>
<html lang="${c.lang}" data-theme="light">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.title)}</title>
<meta name="description" content="${esc(c.description)}">
<link rel="canonical" href="${BASE}${c.path}">
<link rel="alternate" hreflang="zh-CN" href="${BASE}/">
<link rel="alternate" hreflang="en" href="${BASE}/en/">
<link rel="alternate" type="text/plain" title="llms.txt" href="${BASE}/llms.txt">
<meta property="og:title" content="${esc(c.title)}">
<meta property="og:description" content="${esc(c.description)}">
<meta property="og:url" content="${BASE}${c.path}">
<link rel="icon" href="/favicon.ico">
<link rel="apple-touch-icon" href="/icon-192.png">
<meta property="og:image" content="${BASE}/icon-512.png">
<link rel="stylesheet" href="/theme-light.css">
<link rel="stylesheet" href="/theme-dark.css">
<link rel="stylesheet" href="/landing.css">
<script src="/theme-boot.js"></script>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<header class="top"><a class="brand" href="${c.path}"><span class="logo">图</span><span>${esc(c.h1)}</span></a>
<nav class="top-actions"><a class="btn ghost sm" href="${c.alt_path}">${esc(c.alt_lang)}</a><button class="btn ghost sm" id="theme" type="button">◐</button><a class="btn primary sm" href="/app">${esc(c.cta)}</a></nav></header>
<main>
<section class="hero"><h1>${esc(c.h1)}</h1><p class="lead">${c.lead}</p>
<ul class="points">${c.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></section>
<section class="card"><h2>${esc(c.install_h)}</h2>${code(SNIP.claude)}<p class="muted">${esc(c.install_note)}</p></section>
<section class="card"><h2>${esc(c.nocode_h)}</h2>${code(SNIP.curl)}<p class="muted">${esc(c.nocode_note)}</p></section>
<section class="card"><h2>${esc(c.other_h)}</h2><h3>Cursor / Claude Desktop / VS Code / Windsurf</h3>${code(SNIP.json)}<h3>Codex CLI</h3>${code(SNIP.codex)}
<h3>${esc(c.openai_h)}</h3>${code(SNIP.openai)}<p class="muted">${esc(c.openai_note)}</p></section>
<section class="card"><h2>${esc(c.price_h)}</h2><table class="price">${c.price_rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table><p class="muted">${esc(c.price_note)}</p></section>
<section class="card"><h2>${esc(c.faq_h)}</h2>${c.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
<section class="card ai"><h2>${esc(c.ai_h)}</h2><p>${esc(c.ai_text)}</p></section>
</main>
<footer class="foot"><a href="/llms.txt">llms.txt</a><a href="https://glama.ai/mcp/connectors/io.github.lingxiao10/doubao-image-mcp">Glama</a><a href="/connect.md">${esc(c.foot_docs)}</a><a href="${GITHUB}">${esc(c.foot_github)}</a><a href="${c.alt_path}">${esc(c.alt_lang)}</a></footer>
<script src="/landing.js"></script>
</body>
</html>
`;
}

const llms = `# Doubao Image MCP (豆包生图 MCP)

> Image generation for AI agents with ByteDance Doubao Seedream 5.0 Pro. First 3 images free with no API key and no signup. Then CNY 0.30 per standard image / 0.60 per HD image (official Volcengine price, no markup). Unofficial wrapper of the official Volcengine Ark API.

## Use it right now (no install, no key)

POST ${BASE}/api/v1/images
Content-Type: application/json
{"prompt": "a corgi astronaut floating above the moon, watercolor", "aspect_ratio": "1:1", "quality": "standard"}

Response: {"ok": true, "data": {"url": "${BASE}/i/<id>.jpeg", "page": "${BASE}/i/<id>", "width": 1600, "height": 1600, "freeLeft": 2, ...}}
Takes 20–60 s. aspect_ratio: 1:1 4:3 3:4 16:9 9:16 3:2 2:3 21:9. quality: standard | hd. reference_images: up to 4 http(s) URLs or data:image/...;base64 strings for image-to-image editing.
Download: curl -L -o image.jpeg <url>

Errors: {"ok": false, "code": "...", "msg": "human-readable instructions"}. FREE_TRIAL_USED (401) means the 3 free images for this device are used: the user signs up at ${BASE}/app (3 more free), then send Authorization: Bearer <key>. INSUFFICIENT_BALANCE (402): the user tops up at ${BASE}/app. Blocked or failed generations are not charged.

## Install as an MCP server

- Claude Code: claude mcp add --transport http doubao-image ${BASE}/mcp
- With a key: claude mcp add --transport http doubao-image ${BASE}/mcp --header "Authorization: Bearer <key>"
- Cursor / Claude Desktop / VS Code: {"mcpServers": {"doubao-image": {"url": "${BASE}/mcp"}}}
- Codex: [mcp_servers.doubao-image] url = "${BASE}/mcp"
- Tools: generate_image(prompt, aspect_ratio?, quality?, reference_images?), get_account()

## OpenAI-compatible

POST ${BASE}/v1/images/generations with {"prompt": "...", "size": "1024x1024"} and Authorization: Bearer <key>. Returns {"data": [{"url": "..."}]}.

## Links

- Home (中文): ${BASE}/
- Home (English): ${BASE}/en/
- Console, API key, top-up (WeChat Pay, PayPal): ${BASE}/app
- Full API reference: ${BASE}/connect.md
- Claude Code skill: ${BASE}/skill.md
- Source: ${GITHUB}
`;

const skill = readFileSync(path.join(ROOT, 'skills', 'doubao-image', 'SKILL.md'), 'utf8');

mkdirSync(path.join(PUB, 'en'), { recursive: true });
writeFileSync(path.join(PUB, 'index.html'), page(L.zh));
writeFileSync(path.join(PUB, 'en', 'index.html'), page(L.en));
writeFileSync(path.join(PUB, 'llms.txt'), llms);
writeFileSync(path.join(PUB, 'skill.md'), skill);
writeFileSync(path.join(PUB, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /i/\nDisallow: /api/\nSitemap: ${BASE}/sitemap.xml\n`);
writeFileSync(path.join(PUB, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', '/en/', '/llms.txt', '/connect.md'].map((p) => `  <url><loc>${BASE}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log('landing generated');
