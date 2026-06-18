import { h, shuffle, fmtYen, compareAnswer, thinkingAidsBlock, reflectionBlock, relatedTermsBlock } from '../util.js';
import { loadJournal } from '../data.js';
import { recordAnswer } from '../storage.js';

export async function render(root) {
  const all = await loadJournal();
  const queue = shuffle(all);
  const state = { idx: 0, answered: false, correctCount: 0 };

  function draw() {
    root.innerHTML = '';
    const q = queue[state.idx];
    const accountOptions = q.accounts || [];

    root.append(
      h('h2', {}, '仕訳ドリル'),
      h('div', { class: 'muted' }, `${state.idx + 1} / ${queue.length} 問　正解: ${state.correctCount}`),
      h('div', { class: 'progress' }, h('span', { style: { width: `${state.idx / queue.length * 100}%` } })),
      questionCard(q, accountOptions)
    );
  }

  // answer を {debits:[{acc,amt}], credits:[{acc,amt}]} 形式に正規化
  function normalize(q) {
    if (Array.isArray(q.answer)) {
      return {
        debits: q.answer.map(a => ({ acc: a.drAcc, amt: a.drAmt })),
        credits: q.answer.map(a => ({ acc: a.crAcc, amt: a.crAmt })),
      };
    }
    return {
      debits: q.answer.debits || [],
      credits: q.answer.credits || [],
    };
  }

  function questionCard(q, accountOptions) {
    const card = h('div', { class: 'card' });
    const ans = normalize(q);
    card.append(
      h('div', { class: 'q-meta' }, h('span', { class: 'tag' }, q.category || '仕訳')),
      h('div', { class: 'q-text' }, q.question),
      thinkingAidsBlock(q),
    );

    const debInputs = [];
    const credInputs = [];

    const debTable = sideTable('借方', ans.debits.length, accountOptions, debInputs);
    const credTable = sideTable('貸方', ans.credits.length, accountOptions, credInputs);
    const grid = h('div', { class: 'journal-grid' }, debTable, credTable);
    card.append(grid);

    const actions = h('div', { class: 'actions' },
      h('button', { onclick: () => check(q, ans, debInputs, credInputs, card) }, '答え合わせ'),
      h('button', { class: 'ghost', onclick: () => reveal(q, ans, debInputs, credInputs, card) }, '解答を見る'),
    );
    card.append(actions);
    return card;
  }

  function sideTable(label, rowCount, accountOptions, inputsOut) {
    const rows = [];
    for (let i = 0; i < rowCount; i++) {
      const acc = mkAccountInput(accountOptions);
      const amt = mkAmountInput();
      inputsOut.push({ acc, amt });
      rows.push(h('tr', {}, h('td', {}, acc), h('td', { class: 'right' }, amt)));
    }
    return h('div', { class: 'journal-side' },
      h('div', { class: 'journal-side-title' }, label),
      h('table', { class: 'journal-table' },
        h('thead', {}, h('tr', {}, h('th', {}, '科目'), h('th', { class: 'right' }, '金額'))),
        h('tbody', {}, ...rows)
      )
    );
  }

  function mkAccountInput(options) {
    if (options && options.length) {
      return h('select', {},
        h('option', { value: '' }, '― 選択 ―'),
        ...options.map(a => h('option', { value: a }, a))
      );
    }
    return h('input', { type: 'text', placeholder: '勘定科目' });
  }
  function mkAmountInput() {
    return h('input', { type: 'number', placeholder: '0', inputmode: 'numeric' });
  }

  // 順序を問わず科目+金額の組合せが完全一致するか判定
  function matchEntries(userArr, correctArr) {
    if (userArr.length !== correctArr.length) return false;
    const remaining = correctArr.map(c => ({ ...c }));
    for (const u of userArr) {
      const idx = remaining.findIndex(c => compareAnswer(u.acc, c.acc) && Number(u.amt) === Number(c.amt));
      if (idx === -1) return false;
      remaining.splice(idx, 1);
    }
    return true;
  }

  function readInputs(inputs) {
    return inputs.map(i => ({ acc: i.acc.value.trim(), amt: Number(i.amt.value || 0) }));
  }

  function check(q, ans, debInputs, credInputs, card) {
    if (state.answered) return;
    const userDebs = readInputs(debInputs);
    const userCreds = readInputs(credInputs);
    const okDeb = matchEntries(userDebs, ans.debits);
    const okCred = matchEntries(userCreds, ans.credits);
    const allOk = okDeb && okCred;
    state.answered = true;
    state.correctCount += allOk ? 1 : 0;
    recordAnswer(q.id, allOk, q.category || '仕訳');

    card.append(h('div', { class: 'explanation' },
      h('strong', {}, allOk ? '✅ 正解！' : '❌ 不正解'),
      h('div', { style: { marginTop: '6px' } }, '正解：'),
      answerView(ans),
      q.explanation ? h('div', { style: { marginTop: '8px' } }, q.explanation) : ''
    ));
    const rt = relatedTermsBlock(q);
    if (rt) card.append(rt);
    if (!allOk) card.append(reflectionBlock(q.id));
    card.append(h('div', { class: 'actions' },
      h('button', { class: 'success', onclick: next }, '次の問題 →'),
    ));
  }

  function reveal(q, ans, debInputs, credInputs, card) {
    ans.debits.forEach((d, i) => {
      if (!debInputs[i]) return;
      setVal(debInputs[i].acc, d.acc);
      debInputs[i].amt.value = d.amt;
    });
    ans.credits.forEach((c, i) => {
      if (!credInputs[i]) return;
      setVal(credInputs[i].acc, c.acc);
      credInputs[i].amt.value = c.amt;
    });
    if (!state.answered) {
      state.answered = true;
      recordAnswer(q.id, false, q.category || '仕訳');
      card.append(h('div', { class: 'explanation' },
        h('strong', {}, '👁 解答表示'),
        q.explanation ? h('div', { style: { marginTop: '6px' } }, q.explanation) : ''
      ));
      card.append(h('div', { class: 'actions' },
        h('button', { class: 'success', onclick: next }, '次の問題 →'),
      ));
    }
  }
  function setVal(el, v) {
    if (el.tagName === 'SELECT') {
      const opt = Array.from(el.options).find(o => o.value === v);
      if (opt) el.value = v;
      else { const o = document.createElement('option'); o.value = v; o.textContent = v; el.append(o); el.value = v; }
    } else el.value = v;
  }

  function answerView(ans) {
    const rows = Math.max(ans.debits.length, ans.credits.length);
    const body = [];
    for (let i = 0; i < rows; i++) {
      const d = ans.debits[i];
      const c = ans.credits[i];
      body.push(h('tr', {},
        h('td', {}, d ? d.acc : ''),
        h('td', { class: 'right' }, d ? fmtYen(d.amt) : ''),
        h('td', {}, c ? c.acc : ''),
        h('td', { class: 'right' }, c ? fmtYen(c.amt) : ''),
      ));
    }
    return h('table', { class: 'journal-table' },
      h('thead', {}, h('tr', {},
        h('th', {}, '借方'), h('th', { class: 'right' }, '金額'),
        h('th', {}, '貸方'), h('th', { class: 'right' }, '金額')
      )),
      h('tbody', {}, ...body)
    );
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
