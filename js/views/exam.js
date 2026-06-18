import { h, shuffle, choiceExplanationsBlock, reflectionBlock, relatedTermsBlock } from '../util.js';
import { loadExam } from '../data.js';
import { getSettings, pushExamScore, recordAnswer } from '../storage.js';

export async function render(root) {
  const exams = await loadExam();
  const settings = getSettings();

  // ステップ1: 受験回を選ぶ
  function chooser() {
    root.innerHTML = '';
    root.append(
      h('h2', {}, '過去問演習モード'),
      h('p', { class: 'muted' }, `本試験形式で${settings.examTimeMin}分の制限時間付きで解きます。`),
      h('div', { class: 'grid' },
        ...exams.map((ex, i) => h('a', { class: 'tile', href: '#', onclick: (e) => { e.preventDefault(); start(ex); } },
          h('span', { class: 'emoji' }, '📄'),
          h('div', { class: 'label' }, ex.title),
          h('div', { class: 'sub' }, `${ex.questions.length} 問　目安 ${settings.examTimeMin} 分`)
        ))
      )
    );
  }

  let timerId = null;
  function start(ex) {
    const startedAt = Date.now();
    const limitMs = settings.examTimeMin * 60 * 1000;
    const state = {
      idx: 0,
      answers: new Array(ex.questions.length).fill(null), // 選択肢index
      submitted: false,
    };

    function draw() {
      root.innerHTML = '';
      const q = ex.questions[state.idx];
      const timerEl = h('span', { class: 'timer', id: 'exam-timer' }, '00:00');
      root.append(
        h('div', { class: 'row' },
          h('h2', { style: { margin: 0 } }, ex.title),
          h('span', { class: 'spacer' }),
          timerEl,
        ),
        h('div', { class: 'muted', style: { marginTop: '6px' } },
          `${state.idx + 1} / ${ex.questions.length}`),
        h('div', { class: 'progress' }, h('span', { style: { width: `${(state.idx + 1) / ex.questions.length * 100}%` } })),
        questionCard(q),
        navBar(),
      );
      updateTimer(timerEl);
    }

    function updateTimer(el) {
      if (timerId) clearInterval(timerId);
      timerId = setInterval(() => {
        const remain = limitMs - (Date.now() - startedAt);
        if (remain <= 0) { clearInterval(timerId); finish(true); return; }
        const m = Math.floor(remain / 60000);
        const s = Math.floor((remain % 60000) / 1000);
        const txt = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        const cur = document.getElementById('exam-timer');
        if (cur) {
          cur.textContent = txt;
          cur.classList.toggle('warn', remain < 10 * 60 * 1000);
          cur.classList.toggle('over', remain < 60 * 1000);
        }
      }, 500);
    }

    function questionCard(q) {
      const card = h('div', { class: 'card' });
      card.append(
        h('div', { class: 'q-meta' }, h('span', { class: 'tag' }, `問${state.idx + 1}`),
          h('span', { class: 'tag' }, q.category || '')),
        h('div', { class: 'q-text' }, q.question),
        h('div', { class: 'choices' },
          ...q.choices.map((c, i) => h('button', {
            class: 'choice' + (state.answers[state.idx] === i ? ' selected' : ''),
            onclick: () => { state.answers[state.idx] = i; draw(); }
          }, c))
        )
      );
      return card;
    }

    function navBar() {
      return h('div', { class: 'actions' },
        h('button', { class: 'ghost', onclick: () => { state.idx = Math.max(0, state.idx - 1); draw(); }, disabled: state.idx === 0 }, '← 前'),
        h('button', { onclick: () => { state.idx = Math.min(ex.questions.length - 1, state.idx + 1); draw(); }, disabled: state.idx === ex.questions.length - 1 }, '次 →'),
        h('span', { class: 'spacer' }),
        h('button', { class: 'success', onclick: () => finish(false) }, '提出して採点'),
        h('button', { class: 'ghost', onclick: () => { if (confirm('中断して受験回選択に戻りますか？')) { if (timerId) clearInterval(timerId); chooser(); } } }, '中断'),
      );
    }

    function finish(timeUp) {
      if (timerId) clearInterval(timerId);
      let correct = 0;
      ex.questions.forEach((q, i) => {
        const ok = state.answers[i] === q.answer;
        if (ok) correct++;
        recordAnswer(q.id, ok, q.category || '過去問');
      });
      const elapsed = Math.min(limitMs, Date.now() - startedAt);
      const rate = Math.round(correct / ex.questions.length * 100);
      pushExamScore({ title: ex.title, correct, total: ex.questions.length, elapsedMs: elapsed, timeUp });

      root.innerHTML = '';
      root.append(
        h('h2', {}, timeUp ? '⏰ 時間切れ' : '🎉 採点結果'),
        h('div', { class: 'card' },
          h('p', {}, `${ex.title}`),
          h('p', { style: { fontSize: '22px', fontWeight: 700 } }, `${correct} / ${ex.questions.length} 問正解（${rate}%）`),
          h('p', { class: 'muted' }, `所要時間：${Math.floor(elapsed / 60000)}分${Math.floor(elapsed / 1000) % 60}秒`),
        ),
        h('h3', {}, '解説'),
        ...ex.questions.map((q, i) => {
          const yours = state.answers[i];
          const ok = yours === q.answer;
          const card = h('div', { class: 'card' },
            h('div', { class: 'q-meta' },
              h('span', { class: 'tag' }, `問${i + 1}`),
              h('span', { class: ok ? 'pill good' : 'pill bad' }, ok ? '正解' : '不正解')),
            h('div', {}, q.question),
            h('div', { style: { marginTop: '8px' } }, `あなたの解答: ${yours == null ? '(未回答)' : q.choices[yours]}`),
            h('div', {}, `正解: ${q.choices[q.answer]}`),
            q.explanation ? h('div', { class: 'explanation' }, q.explanation) : '',
          );
          const ce = choiceExplanationsBlock(q, yours);
          if (ce) card.append(ce);
          const rt = relatedTermsBlock(q);
          if (rt) card.append(rt);
          if (!ok) card.append(reflectionBlock(q.id));
          return card;
        }),
        h('div', { class: 'actions' },
          h('button', { onclick: chooser }, '別の回を解く'),
          h('button', { class: 'ghost', onclick: () => location.hash = '#/' }, 'ホームへ'),
        )
      );
    }

    draw();
  }

  chooser();
  return () => { if (timerId) clearInterval(timerId); };
}
