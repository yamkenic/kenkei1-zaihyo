// 第5問：精算表（worksheet）
// モードA：決算整理仕訳を1問ずつドリル形式で解く
// 全問終了後：修正後 PL/BS サマリーと当期純利益を表示

import { h, fmtYen, compareAnswer } from '../util.js';
import { loadWorksheetIndex, loadWorksheet } from '../data.js';
import { recordAnswer, recordSrsResult, getSrs, getSrsStats } from '../storage.js';

export async function render(root, ctx = {}) {
  const id = ctx.args && ctx.args[0];
  const list = await loadWorksheetIndex();
  if (!id) return renderIndex(root, list);
  const meta = list.find(x => x.id === id);
  if (!meta) {
    root.append(h('div', { class: 'card' }, h('p', {}, '精算表が見つかりません。')));
    return;
  }
  const ws = await loadWorksheet(meta.file);
  renderSet(root, ws, meta);
}

function renderIndex(root, list) {
  root.append(
    h('h2', {}, '🧾 第5問 精算表'),
    h('div', { class: 'card' },
      h('p', {}, '残高試算表＋決算整理事項から「修正後 PL／BS」を作る形式の問題集。'),
      h('p', { class: 'muted' }, '決算整理仕訳をひとつずつドリル形式で解き、全問終了後に精算表サマリーと当期純利益を確認できます。'),
    ),
    h('div', { class: 'grid' },
      ...list.map(p => {
        const prefix = `ws:${p.id}:`;
        const srsAll = getSrs();
        const learned = Object.keys(srsAll).filter(k => k.startsWith(prefix)).length;
        return h('a', { class: 'tile', href: `#/worksheet/${p.id}` },
          h('span', { class: 'emoji' }, '🧾'),
          h('div', { class: 'label' }, p.title),
          h('div', { class: 'sub' }, `配点 ${p.point}点・${p.level || ''}　${learned ? `🗓 進捗 ${learned}項目` : '🆕 未着手'}`),
        );
      }),
    ),
  );
}

function renderSet(root, ws, meta) {
  const prefix = `ws:${ws.id}:`;
  const allKeys = ws.adjustments.map(a => `${a.id}`);
  const stats = getSrsStats(prefix, allKeys);

  root.append(
    h('h2', {}, '🧾 ' + ws.title),
    ws.note ? h('div', { class: 'muted', style: { marginBottom: '8px' } }, ws.note) : '',
    h('div', { class: 'card srs-banner' },
      h('div', { class: 'row' },
        miniStat('整理事項', stats.total),
        miniStat('🗓 本日復習', stats.due, stats.due > 0 ? 'var(--warn)' : 'var(--ok)'),
        miniStat('✅ 学習済', stats.learned),
        miniStat('🆕 未着手', stats.fresh),
      ),
    ),
    h('div', { class: 'actions', style: { marginBottom: '8px' } },
      h('a', { href: '#/worksheet', class: 'ghost' }, '← 一覧へ戻る'),
    ),
  );

  // 残高試算表表示（折りたたみ）
  root.append(trialBalanceCard(ws.trialBalance));

  // 整理事項リスト（順に解く）
  const state = { idx: 0, results: [] };

  const progressBox = h('div');
  const currentBox = h('div');
  const summaryBox = h('div');
  root.append(progressBox, currentBox, summaryBox);

  function rebuild() {
    progressBox.innerHTML = '';
    progressBox.append(
      h('div', { class: 'muted', style: { marginTop: '8px' } },
        `決算整理 ${Math.min(state.idx + 1, ws.adjustments.length)} / ${ws.adjustments.length}`),
      h('div', { class: 'progress' },
        h('span', { style: { width: `${state.idx / ws.adjustments.length * 100}%` } })),
    );
    currentBox.innerHTML = '';
    summaryBox.innerHTML = '';
    if (state.idx < ws.adjustments.length) {
      currentBox.append(adjustmentCard(ws.adjustments[state.idx], state, rebuild, prefix));
    } else {
      summaryBox.append(summaryCard(ws, state.results));
    }
  }
  rebuild();
}

function miniStat(label, value, color) {
  return h('div', { style: { flex: 1, minWidth: '80px' } },
    h('div', { class: 'muted', style: { fontSize: '12px' } }, label),
    h('div', { style: { fontSize: '20px', fontWeight: 700, color: color || 'var(--fg)' } }, String(value)),
  );
}

function trialBalanceCard(tb) {
  const totalD = tb.reduce((s, r) => s + (r.debit || 0), 0);
  const totalC = tb.reduce((s, r) => s + (r.credit || 0), 0);
  const details = h('details', { class: 'tb-details' },
    h('summary', {}, '📋 決算整理前残高試算表（クリックで開閉）'),
    h('table', { class: 'past-answer-table tb-table' },
      h('thead', {}, h('tr', {},
        h('th', { class: 'right' }, '借方'),
        h('th', {}, '勘定科目'),
        h('th', { class: 'right' }, '貸方'),
      )),
      h('tbody', {},
        ...tb.map(r => h('tr', {},
          h('td', { class: 'right' }, r.debit ? fmtYen(r.debit) : ''),
          h('td', {}, r.account),
          h('td', { class: 'right' }, r.credit ? fmtYen(r.credit) : ''),
        )),
        h('tr', { class: 'tb-total' },
          h('td', { class: 'right' }, fmtYen(totalD)),
          h('td', {}, '合　計'),
          h('td', { class: 'right' }, fmtYen(totalC)),
        ),
      ),
    ),
  );
  return h('div', { class: 'card' }, details);
}

function adjustmentCard(adj, state, rebuild, prefix) {
  const card = h('div', { class: 'card' });
  card.append(
    h('div', { class: 'q-meta' }, h('span', { class: 'tag' }, '決算整理')),
    h('h3', { style: { margin: '4px 0 8px' } }, adj.title),
    h('div', { class: 'q-text' }, adj.question),
  );
  // 思考補助
  const aids = h('details', { class: 'thinking-aids' },
    h('summary', {}, '💡 アプローチ／ヒント'),
    adj.approach ? h('div', {}, h('strong', {}, 'アプローチ：'), adj.approach) : '',
    adj.hint ? h('div', { style: { marginTop: '6px' } }, h('strong', {}, 'ヒント：'), adj.hint) : '',
  );
  card.append(aids);

  // 入力UI（借方／貸方 各複数行）
  const debInputs = [];
  const credInputs = [];
  const debRows = adj.answer.debits.length;
  const credRows = adj.answer.credits.length;
  const debTable = sideTable('借方', debRows, adj.accounts, debInputs);
  const credTable = sideTable('貸方', credRows, adj.accounts, credInputs);
  card.append(h('div', { class: 'journal-grid' }, debTable, credTable));

  const result = h('div');
  const actionBar = h('div', { class: 'actions' });
  card.append(result, actionBar);

  let answered = false;

  function check() {
    if (answered) return;
    const userDeb = debInputs.map(i => ({ acc: i.acc.value.trim(), amt: Number(i.amt.value || 0) }));
    const userCred = credInputs.map(i => ({ acc: i.acc.value.trim(), amt: Number(i.amt.value || 0) }));
    const okDeb = matchEntries(userDeb, adj.answer.debits);
    const okCred = matchEntries(userCred, adj.answer.credits);
    const allOk = okDeb && okCred;
    answered = true;

    recordAnswer(`${prefix}${adj.id}`, allOk, '精算表・決算整理');
    recordSrsResult(`${prefix}${adj.id}`, allOk);

    result.innerHTML = '';
    result.append(h('div', { class: 'explanation' },
      h('strong', {}, allOk ? '✅ 正解！' : '❌ 不正解'),
      h('div', { style: { marginTop: '6px' } }, '正解の仕訳：'),
      answerView(adj.answer),
      adj.explanation ? h('div', { style: { marginTop: '8px' } }, adj.explanation) : '',
    ));

    actionBar.innerHTML = '';
    actionBar.append(h('button', { class: 'success', onclick: () => {
      state.results.push({ id: adj.id, ok: allOk });
      state.idx++;
      rebuild();
    } }, '次へ →'));
  }

  function reveal() {
    adj.answer.debits.forEach((d, i) => {
      if (!debInputs[i]) return;
      setVal(debInputs[i].acc, d.acc);
      debInputs[i].amt.value = d.amt;
    });
    adj.answer.credits.forEach((c, i) => {
      if (!credInputs[i]) return;
      setVal(credInputs[i].acc, c.acc);
      credInputs[i].amt.value = c.amt;
    });
    if (!answered) {
      answered = true;
      recordAnswer(`${prefix}${adj.id}`, false, '精算表・決算整理');
      recordSrsResult(`${prefix}${adj.id}`, false);
      result.innerHTML = '';
      result.append(h('div', { class: 'explanation' },
        h('strong', {}, '👁 解答表示'),
        adj.explanation ? h('div', { style: { marginTop: '6px' } }, adj.explanation) : '',
      ));
      actionBar.innerHTML = '';
      actionBar.append(h('button', { class: 'success', onclick: () => {
        state.results.push({ id: adj.id, ok: false });
        state.idx++;
        rebuild();
      } }, '次へ →'));
    }
  }

  actionBar.append(
    h('button', { onclick: check }, '答え合わせ'),
    h('button', { class: 'ghost', onclick: reveal }, '解答を見る'),
  );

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
      h('tbody', {}, ...rows),
    ),
  );
}

function mkAccountInput(options) {
  if (options && options.length) {
    return h('select', {},
      h('option', { value: '' }, '― 選択 ―'),
      ...options.map(a => h('option', { value: a }, a)),
    );
  }
  return h('input', { type: 'text', placeholder: '勘定科目' });
}

function mkAmountInput() {
  return h('input', { type: 'number', placeholder: '0', inputmode: 'numeric' });
}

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
      h('th', {}, '貸方'), h('th', { class: 'right' }, '金額'),
    )),
    h('tbody', {}, ...body),
  );
}

function summaryCard(ws, results) {
  const ans = ws.answer;
  const okCount = results.filter(r => r.ok).length;
  const total = results.length;

  // PL列
  const plRows = ans.pl.map(r => h('tr', { class: r.label === '当期純利益' ? 'ws-net-income' : '' },
    h('td', {}, r.label),
    h('td', { class: 'right' }, r.side === 'debit' ? fmtYen(r.amount) : ''),
    h('td', { class: 'right' }, r.side === 'credit' ? fmtYen(r.amount) : ''),
  ));
  // BS列
  const bsRows = ans.bs.map(r => h('tr', {},
    h('td', {}, r.label),
    h('td', { class: 'right' }, r.side === 'debit' ? fmtYen(r.amount) : ''),
    h('td', { class: 'right' }, r.side === 'credit' ? fmtYen(r.amount) : ''),
  ));

  return h('div', { class: 'card' },
    h('h3', {}, `🎉 決算整理完了（${okCount} / ${total} 正解）`),
    h('div', { class: 'ws-income-banner' },
      h('div', { class: 'muted' }, '当期純利益'),
      h('div', { style: { fontSize: '32px', fontWeight: 700, color: 'var(--accent)' } },
        fmtYen(ans.income) + ' 千円'),
    ),
    h('h4', { style: { marginTop: '16px' } }, '📊 損益計算書（P/L列）'),
    h('table', { class: 'past-answer-table ws-table' },
      h('thead', {}, h('tr', {},
        h('th', {}, '勘定科目'),
        h('th', { class: 'right' }, '借方'),
        h('th', { class: 'right' }, '貸方'),
      )),
      h('tbody', {}, ...plRows,
        h('tr', { class: 'tb-total' },
          h('td', {}, '合　計'),
          h('td', { class: 'right' }, fmtYen(ans.plDebitTotal)),
          h('td', { class: 'right' }, fmtYen(ans.plCreditTotal)),
        ),
      ),
    ),
    h('h4', { style: { marginTop: '16px' } }, '📊 貸借対照表（B/S列）'),
    h('table', { class: 'past-answer-table ws-table' },
      h('thead', {}, h('tr', {},
        h('th', {}, '勘定科目'),
        h('th', { class: 'right' }, '借方'),
        h('th', { class: 'right' }, '貸方'),
      )),
      h('tbody', {}, ...bsRows,
        h('tr', { class: 'tb-total' },
          h('td', {}, '合　計'),
          h('td', { class: 'right' }, fmtYen(ans.bsDebitTotal)),
          h('td', { class: 'right' }, fmtYen(ans.bsCreditTotal)),
        ),
      ),
    ),
    h('div', { class: 'actions', style: { marginTop: '16px' } },
      h('a', { class: 'button ghost', href: '#/worksheet' }, '一覧へ戻る'),
      h('button', { onclick: () => location.reload() }, 'もう一度解く'),
    ),
  );
}
