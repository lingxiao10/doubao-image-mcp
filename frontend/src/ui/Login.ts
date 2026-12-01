import { h } from './Dom';
import { t, getLang, errText } from '../i18n/trans';
import { Api, ApiError } from '../api/Api';
import type { MeView } from '../../../shared/types';

// 邮箱验证码登录
export function loginCard(freeOnSignup: number, onDone: (me: MeView) => void): HTMLElement {
  const email = h('input', { type: 'email', placeholder: t('login.email'), autocomplete: 'email' }) as HTMLInputElement;
  const code = h('input', { inputmode: 'numeric', maxlength: '6', placeholder: t('login.code'), autocomplete: 'one-time-code' }) as HTMLInputElement;
  const status = h('p', { class: 'status' });
  const say = (text: string, cls = 'status') => { status.className = cls; status.textContent = text; };
  const fail = (e: unknown) => say(errText(e instanceof ApiError ? e.code : 'INTERNAL'), 'status err');
  const send = h('button', { class: 'btn', onclick: async () => {
    (send as HTMLButtonElement).disabled = true;
    say(t('status.loading'));
    try { await Api.emailStart(email.value.trim(), getLang()); say(t('login.sent'), 'status ok'); code.focus(); } catch (e) { fail(e); }
    (send as HTMLButtonElement).disabled = false;
  } }, t('login.send'));
  const verify = h('button', { class: 'btn primary', onclick: async () => {
    say(t('status.loading'));
    try { onDone(await Api.emailVerify(email.value.trim(), code.value.trim())); } catch (e) { fail(e); }
  } }, t('login.verify'));
  return h('section', { class: 'card' },
    h('h2', {}, t('login.title')),
    h('p', { class: 'muted' }, t('login.intro', { n: freeOnSignup })),
    h('div', { class: 'row' }, email, send),
    h('div', { class: 'row' }, code, verify),
    status,
  );
}
