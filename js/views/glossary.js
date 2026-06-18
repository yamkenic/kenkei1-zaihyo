import { h } from '../util.js';
import { loadGlossary } from '../data.js';

export async function render(root) {
  const items = await loadGlossary();
  root.append(h('h2', {}, '📖 用語集'));

  const search = h('input', { type: 'text', placeholder: '🔎 用語を検索', oninput: redraw });
  root.append(h('div', { class: 'card' }, search));

  const listEl = h('div', { class: 'card' });
  root.append(listEl);

  function redraw() {
    const q = search.value.trim();
    listEl.innerHTML = '';
    const filtered = q ? items.filter(it =>
      it.term.includes(q) || it.def.includes(q) || (it.kana || '').includes(q)
    ) : items;
    if (filtered.length === 0) {
      listEl.append(h('p', { class: 'muted' }, '該当なし'));
      return;
    }
    filtered.forEach(it => {
      listEl.append(h('div', { class: 'glossary-item' },
        h('div', { class: 'term' }, it.term, it.kana ? h('span', { class: 'muted' }, ` (${it.kana})`) : ''),
        h('div', { class: 'def' }, it.def),
      ));
    });
  }
  redraw();
}
