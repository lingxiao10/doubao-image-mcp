import fs from 'node:fs';
import express from 'express';
import { AppConfig } from './config/AppConfig';
import { Logger } from './helper/Logger';
import { Port } from './helper/Port';
import { Migrations } from './logic_realize/Migrations';
import { apiRoutes } from './server/ApiRoutes';
import { webRoutes } from './server/WebRoutes';
import { payRoutes } from './server/PayRoutes';
import { mcpRoute } from './server/McpRoute';
import { staticRoutes } from './server/StaticRoutes';

async function main(): Promise<void> {
  Migrations.up();
  await Port.check(AppConfig.PORT, AppConfig.HOST);
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');
  // 微信回调要原始 XML、生图接口要大请求体（参考图），先挂它们再挂全局 JSON
  payRoutes(app);
  apiRoutes(app);
  app.use(express.json({ limit: '24mb' }));
  app.use(express.urlencoded({ extended: false, limit: '256kb' }));
  mcpRoute(app);
  webRoutes(app);
  staticRoutes(app);
  app.listen(AppConfig.PORT, AppConfig.HOST, () => {
    fs.writeFileSync(AppConfig.RUNTIME_PORT_FILE, String(AppConfig.PORT));
    Logger.info('index', `doubao-image listening on http://${AppConfig.HOST}:${AppConfig.PORT}`);
  });
}

main().catch((e) => {
  Logger.error('index', (e as Error).stack ?? String(e));
  process.exit(1);
});
