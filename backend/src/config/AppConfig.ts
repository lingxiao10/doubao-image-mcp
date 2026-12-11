import path from 'node:path';

// 纯配置与常量，零逻辑。路径按编译产物位置（dist/backend/src/config）回推到项目根。
const ROOT = path.resolve(__dirname, '../../../../..');

export const AppConfig = {
  ROOT,
  BRAND: 'Doubao Image MCP',
  PUBLIC_BASE: process.env.TU_PUBLIC_BASE ?? 'https://tu.xfeixie.com',
  // 微信 JSAPI 支付授权目录与网页授权域名沿用飞写（ai.xfeixie.com 的 /api/wallet/），nginx 精确路径转发到本服务
  WECHAT_ENTRY_BASE: process.env.TU_WECHAT_ENTRY_BASE ?? 'https://ai.xfeixie.com',
  PAY_ENTRY_PATH: '/api/wallet/tu-entry',
  PORT: Number(process.env.TU_PORT ?? 19897),
  HOST: '127.0.0.1',
  DB_FILE: process.env.TU_DB_FILE ?? path.join(ROOT, 'data', 'app.db'),
  IMAGE_DIR: process.env.TU_IMAGE_DIR ?? path.join(ROOT, 'data', 'images'),
  BACKUP_DIR: path.join(ROOT, 'data', 'backup'),
  RUNTIME_PORT_FILE: path.join(ROOT, '.runtime-port'),
  FRONTEND_DIST: path.join(ROOT, 'frontend', 'dist'),
  // 可选：本机凭据资料库。开源部署直接用环境变量，文件不存在时全部按空处理
  CREDENTIALS_FILE: process.env.TU_CREDENTIALS_FILE ?? '/home/claudeuser/tools/credentials.local/catalog.json',
  LOG_LEVEL: (process.env.TU_LOG_LEVEL ?? 'info') as 'debug' | 'info' | 'warn' | 'error',
};

export const ArkConfig = {
  ENDPOINT: process.env.TU_ARK_ENDPOINT ?? 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
  MODEL: process.env.TU_ARK_MODEL ?? 'doubao-seedream-5-0-pro-260628',
  MODEL_LABEL: 'Doubao Seedream 5.0 Pro',
  TIMEOUT_MS: 150000,
  DOWNLOAD_TIMEOUT_MS: 30000,
};

// 价格与火山方舟官网一致（seedream-5-0-pro：输出 ≤261 万像素 0.30 元，以上 0.60 元；参考图首张免费，之后 0.02 元/张）
export const PriceConfig = {
  STANDARD_FEN: 30,
  HD_FEN: 60,
  EXTRA_REF_FEN: 2,
  // 2026-12-11 负责人要求控费：Seedream 只允许飞写平台作品生成使用，免费试用/注册赠送默认关闭（env 可显式打开）
  FREE_TRIAL_PER_IP: Number(process.env.TU_FREE_PER_IP ?? 0),
  FREE_TRIAL_DAILY_CAP: Number(process.env.TU_FREE_DAILY_CAP ?? 0),
  FREE_ON_SIGNUP: Number(process.env.TU_FREE_ON_SIGNUP ?? 0),
  USD_TO_FEN: 700,
  PACKS: [
    { id: 'cny10', channel: 'wechat_jsapi', price: 10, currency: 'CNY' },
    { id: 'cny30', channel: 'wechat_jsapi', price: 30, currency: 'CNY' },
    { id: 'cny100', channel: 'wechat_jsapi', price: 100, currency: 'CNY' },
    { id: 'usd2', channel: 'paypal', price: 2, currency: 'USD' },
    { id: 'usd5', channel: 'paypal', price: 5, currency: 'USD' },
    { id: 'usd15', channel: 'paypal', price: 15, currency: 'USD' },
  ] as const,
};

// 尺寸表：standard 全部 ≤261 万像素（0.30 元档），hd 约 370–420 万像素（0.60 元档）
export const SizeConfig = {
  standard: {
    '1:1': [1600, 1600], '4:3': [1824, 1368], '3:4': [1368, 1824], '16:9': [2048, 1152],
    '9:16': [1152, 2048], '3:2': [1920, 1280], '2:3': [1280, 1920], '21:9': [2352, 1008],
  },
  hd: {
    '1:1': [2048, 2048], '4:3': [2368, 1776], '3:4': [1776, 2368], '16:9': [2560, 1440],
    '9:16': [1440, 2560], '3:2': [2496, 1664], '2:3': [1664, 2496], '21:9': [3024, 1296],
  },
} as const;

export const LimitConfig = {
  PROMPT_MAX: 2000,
  REFS_MAX: 4,
  REF_DATA_URL_MAX: 8_000_000,
  SESSION_DAYS: 90,
  EMAIL_CODE_MINUTES: 10,
  EMAIL_CODE_ATTEMPTS: 5,
  EMAIL_CODE_PER_HOUR: 5,
  EMAIL_CODE_PER_IP_HOUR: 10,
  GENERATE_PER_IP_MINUTE: 6,
  HISTORY_MAX: 100,
};

export const MailConfig = {
  FROM: process.env.TU_MAIL_FROM ?? 'Doubao Image MCP <tu@devokai.com>',
};
