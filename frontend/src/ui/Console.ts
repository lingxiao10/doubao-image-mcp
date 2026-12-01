import { h, copyText } from './Dom';
import { t } from '../i18n/trans';
import { Api } from '../api/Api';
import { openPay } from './PayModal';
import { snippets, yuan } from '../logic/Snippets';
import type { MeView, PublicConfigView } from '../../../shared/types';

// 账户卡：余额、赠送张数、Key、充值包、接入片段
export function accountCard(me: MeView, cfg: PublicConfigView, refresh: () => void): HTMLElement {
  const keyBox = h('code', { class: 'key' }, me.apiKey);
  const copyBtn = h('button', { class: 'btn sm', onclick: () => void copyText(me.apiKey, copyBtn, t('btn.copied'), t('btn.copy')) }, t('btn.copy'));
  const rotate = h('button', { class: 'btn ghost sm', onclick: async () => {
    if (!confirm(t('acc.rotate_confirm'))) return;
    await Api.rotateKey().catch(() => undefined);
    refresh();
  } }, t('acc.rotate'));
  const packs = cfg.packs
    .filter((p) => (p.channel === 'paypal' ? cfg.paypal : cfg.wechatPay))
    .map((p) => h('button', { class: 'btn pack', onclick: () => void openPay(p, refresh) },
      h('b', {}, p.currency === 'USD' ? `$${p.price}` : `¥${p.price}`), h('small', { class: 'muted' }, t('pay.credit', { yuan: yuan(p.creditFen) }))));
  return h('section', { class: 'card' },
    h('h2', {}, t('acc.title'), h('small', { class: 'muted' }, ' ' + me.email)),
    h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('small', { class: 'muted' }, t('acc.balance')), h('b', {}, '¥' + yuan(me.balanceFen))),
      h('div', { class: 'stat' }, h('small', { class: 'muted' }, t('acc.free')), h('b', {}, String(me.freeLeft)))),
    h('h3', {}, t('pay.topup')),
    h('div', { class: 'packs' }, ...packs),
    h('h3', {}, t('acc.key')),
    h('div', { class: 'row keyrow' }, keyBox, copyBtn, rotate),
    h('p', { class: 'muted small' }, t('acc.key_hint')),
  );
}

export function installCard(me: MeView): HTMLElement {
  const list = snippets(me.apiKey);
  const pre = h('pre', {}, list[0].text);
  const tabs = list.map((s, i) => h('button', { class: i === 0 ? 'tab on' : 'tab', onclick: (e: Event) => {
    tabs.forEach((b) => b.classList.remove('on'));
    (e.currentTarget as HTMLElement).classList.add('on');
    pre.textContent = s.text;
  } }, s.label));
  const copyBtn = h('button', { class: 'btn sm copy', onclick: () => void copyText(pre.textContent ?? '', copyBtn, t('btn.copied'), t('btn.copy')) }, t('btn.copy'));
  return h('section', { class: 'card' }, h('h2', {}, t('install.title')), h('p', { class: 'muted' }, t('install.key_note')),
    h('div', { class: 'tabs' }, ...tabs), h('div', { class: 'code' }, pre, copyBtn));
}
