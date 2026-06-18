import { h, shuffle, fmtYen, thinkingAidsBlock, reflectionBlock, relatedTermsBlock } from '../util.js';
import { loadCalc } from '../data.js';
import { recordAnswer } from '../storage.js';

export async function render(root) {
  const all = await loadCalc();
  const queue = shuffle(all);
  const state = { idx: 0, answered: false, correctCount: 0 };

  function draw() {
    root.innerHTML = '';
    const q = queue[state.idx];
    root.append(
      h('h2', {}, '計算問題'),
      h('div', { class: 'muted' }, `${state.idx + 1} / ${queue.length} 問　正解: ${state.correctCount}`),
      h('div', { class: 'progress' }, h('span', { style: { width: `${state.idx / queue.length * 100}%` } })),
      questionCard(q),
      h('h3', {}, '🧮 電卓'),
      calculator(),
    );
  }

  function questionCard(q) {
    const card = h('div', { class: 'card' });
    card.append(
      h('div', { class: 'q-meta' }, h('span', { class: 'tag' }, q.category || '計算')),
      h('div', { class: 'q-text' }, q.question),
      thinkingAidsBlock(q),
    );
    const inputs = q.fields.map(f => {
      const inp = h('input', { type: 'number', placeholder: '0', inputmode: 'numeric', step: 'any' });
      return { f, inp };
    });
    const table = h('table', { class: 'journal-table' },
      h('thead', {}, h('tr', {}, h('th', {}, '項目'), h('th', { class: 'right' }, '金額（円）'))),
      h('tbody', {}, ...inputs.map(({ f, inp }) =>
        h('tr', {}, h('td', {}, f.label), h('td', {}, inp))
      ))
    );
    card.append(table);
    card.append(h('div', { class: 'actions' },
      h('button', { onclick: () => check(q, inputs, card) }, '答え合わせ'),
      h('button', { class: 'ghost', onclick: () => reveal(q, inputs, card) }, '解答を見る'),
    ));
    return card;
  }

  function check(q, inputs, card) {
    if (state.answered) return;
    let allOk = true;
    inputs.forEach(({ f, inp }, i) => {
      const got = Number(inp.value);
      const ok = got === f.answer;
      inp.style.borderColor = ok ? 'var(--accent-2)' : 'var(--bad)';
      if (!ok) allOk = false;
    });
    state.answered = true;
    if (allOk) state.correctCount++;
    recordAnswer(q.id, allOk, q.category || '計算');

    card.append(h('div', { class: 'explanation' },
      h('strong', {}, allOk ? '✅ 全問正解' : '❌ 誤りあり'),
      h('div', { style: { marginTop: '6px' } }, '解答：'),
      h('ul', {}, ...q.fields.map(f => h('li', {}, `${f.label}: ${fmtYen(f.answer)} 円`))),
      q.steps && q.steps.length ? h('div', { style: { marginTop: '8px' } },
        h('div', { class: 'aids-title' }, '🔢 解法ステップ'),
        h('ol', {}, ...q.steps.map(s => h('li', {}, s)))) : '',
      q.explanation ? h('div', { style: { marginTop: '8px' } }, q.explanation) : ''
    ));
    const rt = relatedTermsBlock(q);
    if (rt) card.append(rt);
    if (!allOk) card.append(reflectionBlock(q.id));
    card.append(h('div', { class: 'actions' },
      h('button', { class: 'success', onclick: next }, '次の問題 →'),
    ));
  }
  function reveal(q, inputs, card) {
    inputs.forEach(({ f, inp }) => { inp.value = f.answer; });
    if (!state.answered) {
      state.answered = true;
      recordAnswer(q.id, false, q.category || '計算');
      card.append(h('div', { class: 'actions' },
        h('button', { class: 'success', onclick: next }, '次の問題 →')));
    }
  }

  function next() {
    state.answered = false;
    state.idx++;
    if (state.idx >= queue.length) {
      root.innerHTML = '';
      const rate = Math.round(state.correctCount / queue.length * 100);
      root.append(h('h2', {}, '🎉 完了'),
        h('div', { class: 'card' },
          h('p', {}, `${queue.length} 問中 ${state.correctCount} 問正解（${rate}%）`),
          h('div', { class: 'actions' },
            h('button', { onclick: () => location.reload() }, 'もう一度'),
            h('button', { class: 'ghost', onclick: () => location.hash = '#/' }, 'ホームへ')))
      );
      return;
    }
    draw();
  }

  draw();
}

// シンプルな電卓
function calculator() {
  const card = h('div', { class: 'card' });
  let expr = '';
  let display = h('div', { class: 'calc-display' }, '0');
  function set(s) { expr = s; display.textContent = s || '0'; }
  function press(v) {
    if (v === 'C') return set('');
    if (v === '⌫') return set(expr.slice(0, -1));
    if (v === '=') {
      try {
        // 安全のため数式以外は禁止
        if (!/^[0-9+\-*/().% ]*$/.test(expr)) return set('Err');
        const r = Function(`"use strict";return (${expr.replace(/×/g, '*').replace(/÷/g, '/') || '0'})`)();
        set(String(r));
      } catch { set('Err'); }
      return;
    }
    set(expr + v);
  }
  const keys = [
    ['C', '⌫', '%', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '-'],
    ['1', '2', '3', '+'],
    ['0', '.', '='],
  ];
  const pad = h('div', { class: 'calc-pad' });
  keys.flat().forEach(k => {
    const cls = /[÷×\-+%]/.test(k) ? 'op' : (k === '=' ? 'eq' : '');
    pad.append(h('button', { class: cls, onclick: () => press(k) }, k));
  });
  card.append(display, pad);
  return card;
}
