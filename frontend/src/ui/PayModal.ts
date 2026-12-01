import { h } from './Dom';
import { openModal } from './Modal';
import { t, errText } from '../i18n/trans';
import { Api, ApiError } from '../api/Api';
import { poll } from '../logic/Poller';
import { idemKey } from '../logic/Ids';
import type { PackView } from '../../../shared/types';

// 收银台：微信=扫码进公众号网页支付，PayPal=跳 PayPal；3 秒轮询、10 分钟上限
export async function openPay(pack: PackView, onPaid: () => void): Promise<void> {
  const price = pack.currency === 'USD' ? `$${pack.price}` : `¥${pack.price}`;
  const body = h('div', { class: 'pay' }, h('p', { class: 'status' }, t('status.loading')));
  let stop: (() => void) | null = null;
  let rid = '';
  let finished = false;
  const status = (text: string, cls = 'status') => body.querySelector('.status')?.replaceWith(h('p', { class: cls }, text));
  const succeed = () => { finished = true; stop?.(); body.replaceChildren(h('p', { class: 'status ok' }, t('pay.paid'))); onPaid(); };
  const check = async () => {
    if (!rid || finished) return finished;
    const r = await Api.orderStatus(rid);
    if (r.status === 'paid') { succeed(); return true; }
    return false;
  };
  const recheck = h('button', { class: 'btn', onclick: () => void check() }, t('pay.recheck'));
  openModal(t('pay.title', { price }), body, () => { stop?.(); if (!finished && rid) void check(); }, [recheck]);
  try {
    const order = await Api.payOrder(pack.id, idemKey('pay'));
    rid = order.rid;
    if (order.paypalApproveUrl) {
      window.open(order.paypalApproveUrl, '_blank', 'noopener');
      body.replaceChildren(h('p', { class: 'muted' }, t('pay.paypal_wait')),
        h('p', {}, h('a', { href: order.paypalApproveUrl, target: '_blank', rel: 'noopener' }, t('pay.paypal_open'))),
        h('p', { class: 'status' }, ''), h('p', { class: 'muted' }, t('pay.closed_hint')));
    } else {
      body.replaceChildren(h('p', {}, t('pay.scan')), h('img', { class: 'qr', src: order.qrDataUrl ?? '', alt: 'QR' }),
        h('p', { class: 'status' }, ''), h('p', { class: 'muted' }, t('pay.closed_hint')));
      if (/micromessenger/i.test(navigator.userAgent) && order.entryUrl) body.prepend(h('p', {}, h('a', { class: 'btn primary', href: order.entryUrl }, t('pay.open_in_wechat'))));
    }
    stop = poll(check, 3000, 10 * 60000, () => status(t('pay.pending_long'), 'status warn'));
  } catch (e) {
    body.replaceChildren(h('p', { class: 'status err' }, errText(e instanceof ApiError ? e.code : 'INTERNAL')));
  }
}
