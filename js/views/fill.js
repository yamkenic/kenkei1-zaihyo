import { h, shuffle, compareAnswer, thinkingAidsBlock, reflectionBlock, relatedTermsBlock } from '../util.js';
import { loadFill } from '../data.js';
import { recordAnswer } from '../storage.js';

export async function render(root) {
  const all = await loadFill();
  const queue = shuffle(all);
  const state = { idx: 0, answered: false, correctCount: 0 };

  function draw() {
    root.innerHTML = '';
    const q = queue[state.idx];
    root.append(
      h('h2', {}, '穴埋め問題'),
      h('div', { class: 'muted' }, `${state.idx + 1} / ${queue.length} 問　正解: ${state.correctCount}`),
      h('div', { class: 'progress' }, h('span', { style: { width: `${state.idx / queue.length * 100}%` } })),
      questionCard(q),
    );
  }

  function questionCard(q) {
    const card = h('div', { class: 'card' });
    card.append(
      h('div', { class: 'q-meta' },
        h('span', { class: 'tag' }, q.category || '穴埋め'),
        q.title ? h('span', { class: 'tag' }, q.title) : ''
      ),
    );
    const inputs = [];
    const container = h('div', { class: 'q-text' });
    const parts = q.template.split(/(\{\{\d+\}\})/g);
    parts.forEach(p => {
      const m = p.match(/^\{\{(\d+)\}\}$/);
      if (m) {
        const i = Number(m[1]);
        const inp = h('input', { type: 'text', class: 'input-inline', style: { width: '140px', margin: '0 4px' }, placeholder: `(${i + 1})` });
        inputs[i] = inp;
        container.append(inp);
      } else {
        // 改行保持
        p.split(/(\n)/).forEach(seg => {
          if (seg === '\n') container.append(h('br'));
          else if (seg) container.append(document.createTextNode(seg));
        });
      }
    });
    card.append(container);

    card.append(thinkingAidsBlock(q));

    card.append(h('div', { class: 'actions' },
      h('button', { onclick: () => check(q, inputs, card) }, '答え合わせ'),
      h('button', { class: 'ghost', onclick: () => reveal(q, inputs, card) }, '解答を見る'),
    ));
    return card;
  }

  function check(q, inputs, card) {
    if (state.answered) return;
    let allOk = true;
    q.answers.forEach((a, i) => {
      const ok = compareAnswer(inputs[i]?.value || '', a);
      inputs[i].style.borderColor = ok ? 'var(--accent-2)' : 'var(--bad)';
      if (!ok) allOk = false;
    });
    state.answered = true;
    if (allOk) state.correctCount++;
    recordAnswer(q.id, allOk, q.category || '穴埋め');

    card.append(h('div', { class: 'explanation' },
      h('strong', {}, allOk ? '✅ 全問正解' : '❌ 一部誤り'),
      h('div', { style: { marginTop: '6px' } }, '正解：'),
      h('ol', {}, ...q.answers.map(a => h('li', {}, a))),
      q.explanation ? h('div', { style: { marginTop: '6px' } }, q.explanation) : ''
    ));
    const rt = relatedTermsBlock(q);
    if (rt) card.append(rt);
    if (!allOk) card.append(reflectionBlock(q.id));
    card.append(h('div', { class: 'actions' },
      h('button', { class: 'success', onclick: next }, '次の問題 →'),
    ));
  }
  function reveal(q, inputs, card) {
    q.answers.forEach((a, i) => { if (inputs[i]) inputs[i].value = a; });
    if (!state.answered) {
      state.answered = true;
      recordAnswer(q.id, false, q.category || '穴埋め');
      card.append(h('div', { class: 'actions' },
        h('button', { class: 'success', onclick: next }, '次の問題 →')));
    }
  }

  function next() {
    state.answered = false;
    state.idx++;
    if (state.idx >= queue.length) {
      const rate = Math.round(state.correctCount / queue.length * 100);
      root.innerHTML = '';
      root.append(
        h('h2', {}, '🎉 完了'),
        h('div', { class: 'card' },
          h('p', {}, `${queue.length} 問中 ${state.correctCount} 問正解（${rate}%）`),
          h('div', { class: 'actions' },
            h('button', { onclick: () => location.reload() }, 'もう一度'),
            h('button', { class: 'ghost', onclick: () => location.hash = '#/' }, 'ホームへ'),
          )
        )
      );
      return;
    }
    draw();
  }

  draw();
}
