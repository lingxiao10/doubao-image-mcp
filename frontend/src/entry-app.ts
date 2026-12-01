import './styles/base.css';
import './styles/app.css';
import { h, mount } from './ui/Dom';
import { header } from './ui/Header';
import { loginCard } from './ui/Login';
import { accountCard, installCard } from './ui/Console';
import { generateCard, historyCard } from './ui/Generate';
import { t, getLang } from './i18n/trans';
import { Api } from './api/Api';
import type { MeView, PublicConfigView } from '../../shared/types';

// 控制台：未登录显示邮箱登录；登录后显示账户、接入方式、在线试用与历史
const root = document.getElementById('root')!;
let cfg: PublicConfigView | null = null;
let me: MeView | null = null;

async function load(): Promise<void> {
  cfg = cfg ?? await Api.config();
  me = await Api.me().catch(() => null);
  await render();
}

async function render(): Promise<void> {
  document.documentElement.lang = getLang();
  if (!cfg) return;
  if (!me) {
    mount(root, header(), h('main', {}, loginCard(cfg.freeOnSignup, (m) => { me = m; void render(); })));
    return;
  }
  const logout = h('button', { class: 'btn ghost sm', onclick: async () => { await Api.logout().catch(() => undefined); me = null; void render(); } }, t('btn.logout'));
  const images = await Api.images(30).catch(() => []);
  mount(root, header([logout]), h('main', {},
    accountCard(me, cfg, () => void load()),
    generateCard(() => void load()),
    installCard(me),
    historyCard(images)));
}

window.addEventListener('langchange', () => void render());
mount(root, header(), h('main', {}, h('p', { class: 'status' }, t('status.loading'))));
void load();
