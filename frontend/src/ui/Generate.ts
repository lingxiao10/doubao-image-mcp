import { h } from './Dom';
import { t, errText } from '../i18n/trans';
import { Api, ApiError } from '../api/Api';
import { ASPECTS } from '../../../shared/types';
import type { Aspect, ImageView, Quality } from '../../../shared/types';

// 在线试一张 + 我的图片
export function generateCard(onDone: () => void): HTMLElement {
  const prompt = h('textarea', { rows: '3', placeholder: t('gen.placeholder') }) as HTMLTextAreaElement;
  const aspect = h('select', {}, ...ASPECTS.map((a) => h('option', { value: a }, a))) as HTMLSelectElement;
  const quality = h('select', {}, h('option', { value: 'standard' }, t('gen.quality.standard')), h('option', { value: 'hd' }, t('gen.quality.hd'))) as HTMLSelectElement;
  const status = h('p', { class: 'status' });
  const out = h('div', { class: 'result' });
  const btn = h('button', { class: 'btn primary', onclick: async () => {
    (btn as HTMLButtonElement).disabled = true;
    status.className = 'status';
    status.textContent = t('gen.running');
    try {
      const r = await Api.generate({ prompt: prompt.value, aspect_ratio: aspect.value as Aspect, quality: quality.value as Quality });
      status.textContent = '';
      out.replaceChildren(imageTile(r));
      onDone();
    } catch (e) {
      status.className = 'status err';
      status.textContent = errText(e instanceof ApiError ? e.code : 'INTERNAL');
    }
    (btn as HTMLButtonElement).disabled = false;
  } }, t('gen.btn'));
  return h('section', { class: 'card' }, h('h2', {}, t('gen.title')), prompt,
    h('div', { class: 'row' }, h('label', {}, t('gen.aspect'), ' ', aspect), quality, btn), status, out);
}

export function imageTile(v: ImageView): HTMLElement {
  return h('a', { class: 'tile', href: v.page, target: '_blank', rel: 'noopener' },
    h('img', { src: v.url, alt: v.prompt, loading: 'lazy' }), h('span', { class: 'small muted' }, v.prompt));
}

export function historyCard(list: ImageView[]): HTMLElement {
  return h('section', { class: 'card' }, h('h2', {}, t('gen.history')),
    list.length ? h('div', { class: 'grid' }, ...list.map(imageTile)) : h('p', { class: 'muted' }, t('gen.empty')));
}
