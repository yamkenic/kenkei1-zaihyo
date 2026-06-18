import { h, shuffle, thinkingAidsBlock, choiceExplanationsBlock, reflectionBlock, relatedTermsBlock } from '../util.js';
import { loadQuiz } from '../data.js';
import { recordAnswer, getSettings, getHistory } from '../storage.js';

export async function render(root, ctx) {
  const all = await loadQuiz();
  const params = ctx?.params || {};
  let pool = all;
  if (params.cat) pool = pool.filter(q => q.category === params.cat);
  if (params.weak === '1') {
    const hist = getHistory();
    pool = pool.filter(q => hist[q.id]?.review);
  }
  if (pool.length === 0) {
    root.append(h('h2', {}, '一問一答'),
      h('div', { class: 'card' }, h('p', {}, '出題できる問題がありません。')));
    return;
  }
  const settings = getSettings();
  const queue = shuffle(pool);
  const state = { idx: 0, answered: false, correctCount: 0 };

  const cats = Array.from(new Set(all.map(q => q.category)));

  function renderTop() {
    root.innerHTML = '';
    root.append(
      h('div', { class: 'row' },
        h('h2', { style: { margin: 0 } }, '一問一答クイズ'),
        h('span', { class: 'spacer' }),
        h('select', { class: 'input-inline', onchange: (e) => {
          const v = e.target.value;
          location.hash = v ? `#/quiz?cat=${encodeURIComponent(v)}` : '#/quiz';
        }},
          h('option', { value: '' }, '全カテゴリ'),
          ...cats.map(c => h('option', { value: c, selected: params.cat === c }, c))
        ),
      ),
      h('div', { class: 'muted', style: { marginTop: '4px' } },
        `${state.idx + 1} / ${queue.length} 問　正解: ${state.correctCount}`),
      h('div', { class: 'progress' }, h('span', { style: { width: `${(state.idx) / queue.length * 100}%` } })),
      questionCard(),
    );
  }

  function questionCard() {
    const q = queue[state.idx];
    const choices = settings.shuffleChoices ? shuffle(q.choices.map((c, i) => ({ c, i }))) : q.choices.map((c, i) => ({ c, i }));
    const card = h('div', { class: 'card' });
    card.append(
      h('div', { class: 'q-meta' },
        h('span', { class: 'tag' }, q.category || '未分類'),
        ...(q.tags?.map(t => h('span', { class: 'tag' }, `#${t}`)) || [])
      ),
      h('div', { class: 'q-text' }, q.question),
      thinkingAidsBlock(q),
      h('div', { class: 'choices' },
        ...choices.map(({ c, i }) => h('button', {
          class: 'choice',
          onclick: () => answer(i, c, card)
        }, c))
      )
    );
    return card;
  }

  function answer(selectedIdx, selectedText, card) {
    if (state.answered) return;
    state.answered = true;
    const q = queue[state.idx];
    const correct = selectedIdx === q.answer;
    if (correct) state.correctCount++;
    recordAnswer(q.id, correct, q.category);

    // ボタンの色付け
    card.querySelectorAll('.choice').forEach((btn) => {
      const label = btn.textContent;
      if (label === q.choices[q.answer]) btn.classList.add('correct');
      else if (label === selectedText) btn.classList.add('wrong');
      btn.disabled = true;
    });

    if (settings.showExplanationImmediately) {
      card.append(h('div', { class: 'explanation' },
        h('strong', {}, correct ? '✅ 正解' : '❌ 不正解'),
        q.explanation ? h('div', { style: { marginTop: '6px' } }, q.explanation) : ''
      ));
      const ce = choiceExplanationsBlock(q, selectedIdx);
      if (ce) card.append(ce);
      const rt = relatedTermsBlock(q);
      if (rt) card.append(rt);
      if (!correct) card.append(reflectionBlock(q.id));
    }
    card.append(h('div', { class: 'actions' },
      h('button', { class: 'success', onclick: next }, '次の問題 →'),
      h('button', { class: 'ghost', onclick: () => location.hash = '#/' }, 'ホームへ')
    ));
  }

  function next() {
    state.answered = false;
    state.idx++;
    if (state.idx >= queue.length) {
      root.innerHTML = '';
      const rate = Math.round(state.correctCount / queue.length * 100);
      root.append(
        h('h2', {}, '🎉 完了'),
        h('div', { class: 'card' },
          h('p', {}, `${queue.length} 問中 ${state.correctCount} 問正解（${rate}%）`),
          h('div', { class: 'actions' },
            h('button', { onclick: () => location.reload() }, 'もう一度'),
            h('button', { class: 'ghost', onclick: () => location.hash = '#/review' }, '復習リストへ'),
            h('button', { class: 'ghost', onclick: () => location.hash = '#/' }, 'ホームへ'),
          )
        )
      );
      return;
    }
    renderTop();
  }

  renderTop();
}
