import { h, fmtYen, shuffle } from '../util.js';
import { loadPastIndex, loadPastSet } from '../data.js';
import { recordAnswer, recordSrsResult, getSrs, getSrsStats } from '../storage.js';
import { TEMPLATES } from '../templates/calc-templates.js';

export async function render(root, ctx = {}) {
  const id = ctx.args && ctx.args[0];
  const index = await loadPastIndex();
  if (!id) return renderIndex(root, index);
  const meta = index.find(x => x.id === id);
  if (!meta) {
    root.append(h('div', { class: 'card' }, h('p', {}, '過去問が見つかりません。')));
    return;
  }
  const set = await loadPastSet(meta.file);
  renderSet(root, set, meta, ctx.params || {});
}

function renderIndex(root, list) {
  root.append(
    h('h2', {}, '過去問演習'),
    h('div', { class: 'card' },
      h('p', {}, '実際の本試験問題（自動採点が可能な大問のみ）。'),
      h('p', { class: 'muted' }, '🔀 用語群や小問順は毎回シャッフルされ、🗓 間隔反復で「忘れた頃」に復習が促されます。'),
    ),
    h('div', { class: 'grid' },
      ...list.map(p => {
        const stats = peekStats(p);
        return h('a', { class: 'tile', href: `#/past/${p.id}` },
          h('span', { class: 'emoji' }, '🗂'),
          h('div', { class: 'label' }, p.title),
          h('div', { class: 'sub' }, `${p.summary}（${p.totalPoint}点分）`),
          stats ? h('div', { class: 'sub', style: { color: stats.due > 0 ? 'var(--warn)' : 'var(--ok)' } },
            `🗓 復習待ち ${stats.due} / 学習済 ${stats.learned}`) : '',
        );
      })
    )
  );
}

function peekStats(p) {
  // 学習統計のおおざっぱな表示（精緻な数は開いた時に算出）
  const all = getSrs();
  const prefix = `past:${p.id}:`;
  const keys = Object.keys(all).filter(k => k.startsWith(prefix));
  if (!keys.length) return null;
  const today = new Date().toISOString().slice(0, 10);
  const due = keys.filter(k => !all[k].due || all[k].due <= today).length;
  return { learned: keys.length, due };
}

function renderSet(root, set, meta, params) {
  const dueOnly = params.due === '1';
  // SRSキー全体を構築
  const allKeys = [];
  set.sections.forEach(sec => {
    if (sec.type === 'fill-symbol') sec.blanks.forEach(b => allKeys.push(`s${sec.no}:b${b.no}`));
    else if (sec.type === 'ab') sec.items.forEach(it => allKeys.push(`s${sec.no}:i${it.no}`));
    else if (sec.type === 'calc') sec.fields.forEach((_, i) => allKeys.push(`s${sec.no}:f${i}`));
    else if (sec.type === 'journal-set') sec.questions.forEach(q => allKeys.push(`s${sec.no}:q${q.no}`));
  });
  const prefix = `past:${set.id}:`;
  const stats = getSrsStats(prefix, allKeys);

  root.append(
    h('h2', {}, '🗂 ' + set.title),
    set.note ? h('div', { class: 'muted', style: { marginBottom: '8px' } }, set.note) : '',
    h('div', { class: 'card srs-banner' },
      h('div', { class: 'row' },
        statBox('全設問', stats.total, ''),
        statBox('🗓 本日復習', stats.due, stats.due > 0 ? 'var(--warn)' : 'var(--ok)'),
        statBox('✅ 学習済', stats.learned, ''),
        statBox('🆕 未着手', stats.fresh, ''),
      ),
      h('div', { class: 'actions', style: { marginTop: '8px' } },
        dueOnly
          ? h('a', { href: `#/past/${set.id}`, class: 'ghost' }, '全問モードに戻る')
          : h('a', { href: `#/past/${set.id}?due=1`, class: 'ghost' }, `🗓 本日復習のみ表示（${stats.due}問）`),
      ),
    ),
    h('div', { class: 'actions', style: { marginBottom: '8px' } },
      h('a', { href: '#/past', class: 'ghost' }, '← 一覧へ戻る')
    ),
  );

  // 期限到来キー集合
  const today = new Date().toISOString().slice(0, 10);
  const srsAll = getSrs();
  const isDue = (key) => {
    const r = srsAll[prefix + key];
    return !r || !r.due || r.due <= today;
  };

  set.sections.forEach(sec => {
    if (sec.type === 'fill-symbol') root.append(renderFillSymbol(sec, prefix, isDue, dueOnly));
    else if (sec.type === 'ab') root.append(renderAB(sec, prefix, isDue, dueOnly));
    else if (sec.type === 'calc') root.append(renderCalc(sec, prefix, isDue, dueOnly));
    else if (sec.type === 'journal-set') root.append(renderJournalSet(sec, prefix, isDue, dueOnly));
  });
}

function statBox(label, value, color) {
  return h('div', { style: { flex: 1, minWidth: '80px' } },
    h('div', { class: 'muted', style: { fontSize: '12px' } }, label),
    h('div', { style: { fontSize: '20px', fontWeight: 700, color: color || 'var(--fg)' } }, String(value)),
  );
}

function dueBadge(due) {
  if (!due) return '';
  return h('span', { class: 'due-badge', title: '本日復習対象' }, '🗓 復習');
}

// ============= 第2問形式：穴埋め＋記号選択 =============
function renderFillSymbol(sec, prefix, isDue, dueOnly) {
  const card = h('div', { class: 'card' });
  card.append(
    h('h3', {}, `〔第${sec.no}問〕 ${sec.title}`),
    h('div', { class: 'muted' }, `配点 ${sec.point} 点`),
    h('p', {}, sec.instructions),
  );

  // ★ A戦略：用語群の選択肢順序をシャッフル（記号→意味の固定記憶を防ぐ）
  const shuffledChoices = shuffle(sec.choices);

  const inputs = {}; // {no: [select,select...]}
  const passageNode = h('div', { class: 'past-passage' });
  const parts = sec.passage.split(/(【\d+】)/);
  parts.forEach(p => {
    const m = p.match(/^【(\d+)】$/);
    if (m) {
      const no = Number(m[1]);
      const sel = h('select', { class: 'past-blank' },
        h('option', { value: '' }, `[${no}]`),
        ...shuffledChoices.map(c => h('option', { value: c.key }, `${c.key}:${c.label}`))
      );
      // dueOnlyモード：期限到来していない設問は disabled で薄く表示
      const due = isDue(`s${sec.no}:b${no}`);
      if (dueOnly && !due) { sel.disabled = true; sel.classList.add('past-faded'); }
      if (!inputs[no]) inputs[no] = [];
      inputs[no].push(sel);
      passageNode.append(sel);
      if (due && dueOnly) passageNode.append(dueBadge(true));
    } else {
      const lines = p.split('\n');
      lines.forEach((line, i) => {
        if (i > 0) passageNode.append(h('br'));
        passageNode.append(document.createTextNode(line));
      });
    }
  });
  card.append(passageNode);

  // 用語群（シャッフル後の順序で表示）
  const groupBox = h('div', { class: 'past-choices' });
  groupBox.append(h('div', { class: 'past-choices-title' }, '＜用語群（毎回シャッフル）＞'));
  const grid = h('div', { class: 'past-choices-grid' });
  shuffledChoices.forEach(c => {
    grid.append(h('span', { class: 'past-chip' }, `${c.key} ${c.label}`));
  });
  groupBox.append(grid);
  card.append(groupBox);

  const result = h('div');
  card.append(result);

  const actions = h('div', { class: 'actions' },
    h('button', {
      onclick: () => {
        let okCount = 0;
        const rows = [];
        sec.blanks.forEach(b => {
          const els = inputs[b.no] || [];
          // 同番号の最初の入力値を全selectへ反映
          const userVal = els[0] ? els[0].value : '';
          els.forEach(el => { if (el !== els[0]) el.value = userVal; });
          const ok = userVal === b.answer;
          els.forEach(el => {
            el.classList.remove('past-ok', 'past-ng');
            el.classList.add(ok ? 'past-ok' : 'past-ng');
          });
          if (ok) okCount++;
          // ★ C戦略：SRS記録
          const due = isDue(`s${sec.no}:b${b.no}`);
          if (!dueOnly || due) {
            recordSrsResult(`${prefix}s${sec.no}:b${b.no}`, ok);
          }
          rows.push({ b, userVal, ok });
        });
        const total = sec.blanks.length;
        recordAnswer(`r-${sec.no}-set`, okCount === total, `過去問・第${sec.no}問`);
        result.innerHTML = '';
        result.append(h('div', { class: 'explanation' },
          h('strong', {}, `結果: ${okCount} / ${total} 正解`),
          h('table', { class: 'past-answer-table' },
            h('thead', {}, h('tr', {}, h('th', {}, '番号'), h('th', {}, '正解'), h('th', {}, 'あなた'), h('th', {}, '判定'))),
            h('tbody', {}, ...rows.map(r => {
              const ansChoice = sec.choices.find(c => c.key === r.b.answer);
              return h('tr', {},
                h('td', {}, `[${r.b.no}]`),
                h('td', {}, `${r.b.answer} : ${ansChoice ? ansChoice.label : ''}`),
                h('td', {}, r.userVal || '-'),
                h('td', { style: { color: r.ok ? 'var(--ok)' : 'var(--bad)' } }, r.ok ? '○' : '×'),
              );
            }))
          ),
          h('div', { class: 'muted', style: { marginTop: '6px' } },
            '🗓 結果に応じて次回復習日を更新しました（正解：間隔拡大／不正解：翌日に再出題）'),
        ));
      }
    }, '答え合わせ'),
    h('button', {
      class: 'ghost',
      onclick: () => sec.blanks.forEach(b => (inputs[b.no] || []).forEach(el => el.value = b.answer))
    }, '解答を表示'),
  );
  card.append(actions);
  return card;
}

// ============= 第3問形式：A/B 正誤判定 =============
function renderAB(sec, prefix, isDue, dueOnly) {
  const card = h('div', { class: 'card' });
  card.append(
    h('h3', {}, `〔第${sec.no}問〕 ${sec.title}`),
    h('div', { class: 'muted' }, `配点 ${sec.point} 点　🔀 出題順は毎回シャッフル`),
    h('p', {}, sec.instructions),
  );

  // ★ A戦略：出題順をシャッフル（順番＝Aパターン記憶を防ぐ）
  const items = shuffle(sec.items);

  const inputs = {};
  const list = h('div');
  items.forEach((it, displayIdx) => {
    const due = isDue(`s${sec.no}:i${it.no}`);
    const row = h('div', { class: 'ab-item' + (dueOnly && !due ? ' past-faded' : '') });
    row.append(h('div', { class: 'ab-num' }, `${displayIdx + 1}.`));
    const textCell = h('div', { class: 'ab-text' }, it.text);
    if (dueOnly && due) textCell.append(' ', dueBadge(true));
    row.append(textCell);
    const radios = h('div', { class: 'ab-radios' });
    ['A', 'B'].forEach(v => {
      const id = `ab-${sec.no}-${it.no}-${v}`;
      const input = h('input', { type: 'radio', name: `ab-${sec.no}-${it.no}`, value: v, id });
      if (dueOnly && !due) input.disabled = true;
      radios.append(input, h('label', { for: id }, v));
      if (!inputs[it.no]) inputs[it.no] = [];
      inputs[it.no].push(input);
    });
    row.append(radios);
    list.append(row);
  });
  card.append(list);

  const result = h('div');
  card.append(result);

  const actions = h('div', { class: 'actions' },
    h('button', {
      onclick: () => {
        let okCount = 0;
        const rows = [];
        sec.items.forEach(it => {
          const radios = inputs[it.no] || [];
          const checked = radios.find(r => r.checked);
          const userVal = checked ? checked.value : '';
          const ok = userVal === it.answer;
          if (ok) okCount++;
          rows.push({ it, userVal, ok });
          const due = isDue(`s${sec.no}:i${it.no}`);
          if (!dueOnly || due) {
            recordSrsResult(`${prefix}s${sec.no}:i${it.no}`, ok);
          }
        });
        const total = sec.items.length;
        recordAnswer(`r-${sec.no}-set`, okCount === total, `過去問・第${sec.no}問`);
        result.innerHTML = '';
        result.append(h('div', { class: 'explanation' },
          h('strong', {}, `結果: ${okCount} / ${total} 正解`),
          h('table', { class: 'past-answer-table' },
            h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, '正解'), h('th', {}, 'あなた'), h('th', {}, '判定'))),
            h('tbody', {}, ...rows.map(r => h('tr', {},
              h('td', {}, String(r.it.no)),
              h('td', {}, r.it.answer),
              h('td', {}, r.userVal || '-'),
              h('td', { style: { color: r.ok ? 'var(--ok)' : 'var(--bad)' } }, r.ok ? '○' : '×'),
            )))
          ),
          h('div', { class: 'muted', style: { marginTop: '6px' } },
            '🗓 結果に応じて次回復習日を更新しました'),
        ));
      }
    }, '答え合わせ'),
    h('button', {
      class: 'ghost',
      onclick: () => items.forEach(it => (inputs[it.no] || []).forEach(r => { r.checked = (r.value === it.answer); }))
    }, '解答を表示'),
  );
  card.append(actions);
  return card;
}

// ============= 第4問形式：計算（数値入力） =============
// sec.template が指定されている場合はパラメトリック問題（毎回数値変化）
function renderCalc(sec, prefix, isDue, dueOnly) {
  const card = h('div', { class: 'card' });
  card.append(
    h('h3', {}, `〔第${sec.no}問〕 ${sec.title}`),
    h('div', { class: 'muted' }, `配点 ${sec.point} 点`),
  );

  // 「オリジナル」または「ランダム生成」の状態を持つ
  const tpl = sec.template ? TEMPLATES[sec.template] : null;
  const state = {
    mode: 'original',   // 'original' | 'random'
    instance: { preamble: sec.preamble, fields: sec.fields }, // 表示中の問題インスタンス
  };

  // 表示エリア（再描画される部分）
  const modeBar = h('div', { class: 'calc-mode-bar' });
  const preambleEl = h('pre', { class: 'past-preamble' });
  const formBox = h('div', { class: 'past-calc-form' });
  const result = h('div');
  const actionsBox = h('div', { class: 'actions' });

  if (tpl) {
    card.append(modeBar);
  }
  card.append(preambleEl, formBox, result, actionsBox);

  function rebuild() {
    preambleEl.textContent = state.instance.preamble;
    formBox.innerHTML = '';
    result.innerHTML = '';
    actionsBox.innerHTML = '';

    const inputs = [];
    state.instance.fields.forEach((f, i) => {
      const id = `pc-${sec.no}-${i}-${Math.random().toString(36).slice(2, 7)}`;
      const due = isDue(`s${sec.no}:f${i}`);
      const labelEl = h('label', { for: id }, f.label, dueOnly && due && state.mode === 'original' ? [' ', dueBadge(true)] : '');
      const input = h('input', { type: 'number', id, placeholder: '0', inputmode: 'numeric' });
      if (state.mode === 'original' && dueOnly && !due) input.disabled = true;
      inputs.push(input);
      formBox.append(labelEl, input);
    });

    // モード表示
    if (tpl) {
      modeBar.innerHTML = '';
      modeBar.append(
        h('span', { class: 'mode-chip' + (state.mode === 'original' ? ' active' : '') }, '📋 オリジナル問題'),
        h('span', { class: 'mode-chip' + (state.mode === 'random' ? ' active' : '') }, '🎲 数値ランダム'),
      );
    }

    actionsBox.append(
      h('button', {
        onclick: () => {
          let okCount = 0;
          const rows = state.instance.fields.map((f, i) => {
            const userVal = Number(inputs[i].value || 0);
            const ok = userVal === Number(f.answer);
            if (ok) okCount++;
            inputs[i].classList.remove('past-ok', 'past-ng');
            inputs[i].classList.add(ok ? 'past-ok' : 'past-ng');
            return { f, userVal, ok };
          });
          const total = state.instance.fields.length;
          // SRS記録：オリジナル問題の場合のみフィールド単位、ランダムの場合は全問正解で1回習熟
          if (state.mode === 'original') {
            rows.forEach((r, i) => {
              const due = isDue(`s${sec.no}:f${i}`);
              if (!dueOnly || due) recordSrsResult(`${prefix}s${sec.no}:f${i}`, r.ok);
            });
          } else {
            recordSrsResult(`${prefix}s${sec.no}:tpl`, okCount === total);
          }
          recordAnswer(`r-${sec.no}-set`, okCount === total, `過去問・第${sec.no}問`);

          result.innerHTML = '';
          result.append(h('div', { class: 'explanation' },
            h('strong', {}, `結果: ${okCount} / ${total} 正解`),
            h('table', { class: 'past-answer-table' },
              h('thead', {}, h('tr', {}, h('th', {}, '設問'), h('th', {}, '正解'), h('th', {}, 'あなた'), h('th', {}, '判定'))),
              h('tbody', {}, ...rows.map(r => h('tr', {},
                h('td', {}, r.f.label),
                h('td', { class: 'right' }, fmtYen(r.f.answer)),
                h('td', { class: 'right' }, r.userVal ? fmtYen(r.userVal) : '-'),
                h('td', { style: { color: r.ok ? 'var(--ok)' : 'var(--bad)' } }, r.ok ? '○' : '×'),
              )))
            ),
            // 解法（formula）を持つフィールドがあれば表示（テンプレ問題用）
            ...rows.filter(r => r.f.formula).map(r =>
              h('div', { class: 'formula-box' },
                h('strong', {}, '💡 ' + r.f.label + '：'),
                h('div', {}, r.f.formula),
              )
            ),
            h('div', { class: 'muted', style: { marginTop: '6px' } },
              state.mode === 'original'
                ? '🗓 結果に応じて次回復習日を更新しました'
                : '🎲 解法を覚えていれば数値が変わっても解けます。連続正解で出題間隔が伸びます。'),
          ));
        }
      }, '答え合わせ'),
      h('button', {
        class: 'ghost',
        onclick: () => state.instance.fields.forEach((f, i) => { inputs[i].value = f.answer; })
      }, '解答を表示'),
    );
    if (tpl) {
      actionsBox.append(
        h('button', {
          class: 'ghost',
          onclick: () => {
            state.mode = 'random';
            state.instance = tpl.generate();
            rebuild();
          }
        }, '🎲 数値を変えて再出題'),
        h('button', {
          class: 'ghost',
          onclick: () => {
            state.mode = 'original';
            state.instance = { preamble: sec.preamble, fields: sec.fields };
            rebuild();
          }
        }, '📋 オリジナルに戻す'),
      );
    }
  }

  rebuild();
  return card;
}

// ============= 第4問形式：仕訳セット（記号＋金額） =============
function renderJournalSet(sec, prefix, isDue, dueOnly) {
  const card = h('div', { class: 'card' });
  card.append(
    h('h3', {}, `〔第${sec.no}問〕 ${sec.title}`),
    h('div', { class: 'muted' }, `配点 ${sec.point} 点`),
  );
  if (sec.instructions) card.append(h('p', {}, sec.instructions));
  if (sec.preamble) card.append(h('pre', { class: 'past-preamble' }, sec.preamble));

  // 用語群（記号→科目名 の対応表）
  if (sec.choices && sec.choices.length) {
    const tagBox = h('div', { class: 'fill-choice-list', style: { marginBottom: '8px' } });
    tagBox.append(h('div', { class: 'muted', style: { marginBottom: '4px' } }, '＜勘定科目群＞'));
    const tagInner = h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px' } });
    sec.choices.forEach(c => {
      tagInner.append(h('span', { class: 'tag' }, `${c.key} ${c.label}`));
    });
    tagBox.append(tagInner);
    card.append(tagBox);
  }

  const choiceMap = Object.fromEntries((sec.choices || []).map(c => [c.key, c.label]));
  const buildSelect = (selectedKey) => {
    const sel = h('select', {});
    sel.append(h('option', { value: '' }, '― 選択 ―'));
    (sec.choices || []).forEach(c => {
      sel.append(h('option', { value: c.key }, `${c.key} ${c.label}`));
    });
    if (selectedKey) sel.value = selectedKey;
    return sel;
  };

  const allInputs = []; // [{q, debSel:[], debAmt:[], credSel:[], credAmt:[]}]
  sec.questions.forEach((q) => {
    const qBox = h('div', { class: 'card', style: { marginTop: '12px', background: 'var(--bg-elev)' } });
    const due = isDue(`s${sec.no}:q${q.no}`);
    qBox.append(
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
        h('strong', {}, `問${q.no}`),
        q.scene ? h('span', {}, q.scene) : '',
        dueOnly && due ? dueBadge(true) : '',
      )
    );

    const debs = q.debits || [];
    const creds = q.credits || [];
    const rowCount = Math.max(debs.length, creds.length);

    const tbl = h('table', { class: 'journal-table' });
    tbl.append(h('thead', {},
      h('tr', {},
        h('th', { colspan: 2 }, '借方'),
        h('th', { colspan: 2 }, '貸方'),
      ),
      h('tr', {},
        h('th', {}, '記号・勘定科目'),
        h('th', { class: 'right' }, '金額'),
        h('th', {}, '記号・勘定科目'),
        h('th', { class: 'right' }, '金額'),
      ),
    ));
    const tbody = h('tbody', {});
    const debSel = [], debAmt = [], credSel = [], credAmt = [];
    for (let i = 0; i < rowCount; i++) {
      const ds = i < debs.length ? buildSelect() : h('span', { class: 'muted' }, '―');
      const da = i < debs.length ? h('input', { type: 'number', placeholder: '0', inputmode: 'numeric' }) : h('span', { class: 'muted' }, '―');
      const cs = i < creds.length ? buildSelect() : h('span', { class: 'muted' }, '―');
      const ca = i < creds.length ? h('input', { type: 'number', placeholder: '0', inputmode: 'numeric' }) : h('span', { class: 'muted' }, '―');
      if (i < debs.length) { debSel.push(ds); debAmt.push(da); }
      if (i < creds.length) { credSel.push(cs); credAmt.push(ca); }
      tbody.append(h('tr', {},
        h('td', {}, ds),
        h('td', { class: 'right' }, da),
        h('td', {}, cs),
        h('td', { class: 'right' }, ca),
      ));
    }
    tbl.append(tbody);
    qBox.append(tbl);

    if (dueOnly && !due) {
      [...debSel, ...credSel, ...debAmt, ...credAmt].forEach(el => { if (el && 'disabled' in el) el.disabled = true; });
    }

    const result = h('div');
    qBox.append(result);

    allInputs.push({ q, qBox, debSel, debAmt, credSel, credAmt, result });
    card.append(qBox);
  });

  const summary = h('div');
  const actions = h('div', { class: 'actions' },
    h('button', {
      onclick: () => {
        let totalCorrect = 0;
        allInputs.forEach(x => {
          const { q, debSel, debAmt, credSel, credAmt, result } = x;
          const due = isDue(`s${sec.no}:q${q.no}`);
          if (dueOnly && !due) return;
          let allOk = true;
          const checkRows = (sels, amts, expected) => {
            return expected.map((e, i) => {
              const userKey = sels[i].value;
              const userAmt = Number(amts[i].value || 0);
              const ok = userKey === e.key && userAmt === Number(e.amount);
              sels[i].classList.remove('past-ok', 'past-ng');
              amts[i].classList.remove('past-ok', 'past-ng');
              sels[i].classList.add(ok ? 'past-ok' : 'past-ng');
              amts[i].classList.add(ok ? 'past-ok' : 'past-ng');
              if (!ok) allOk = false;
              return { e, userKey, userAmt, ok };
            });
          };
          const debRes = checkRows(debSel, debAmt, q.debits || []);
          const credRes = checkRows(credSel, credAmt, q.credits || []);
          if (allOk) totalCorrect++;
          recordSrsResult(`${prefix}s${sec.no}:q${q.no}`, allOk);

          result.innerHTML = '';
          result.append(h('div', { class: 'explanation' },
            h('div', { style: { color: allOk ? 'var(--ok)' : 'var(--bad)', fontWeight: 700 } },
              allOk ? '○ 完答' : '× 部分誤り'),
            h('table', { class: 'past-answer-table' },
              h('thead', {}, h('tr', {},
                h('th', {}, '区分'), h('th', {}, '正解（記号・科目）'), h('th', { class: 'right' }, '金額'), h('th', {}, '判定')
              )),
              h('tbody', {},
                ...debRes.map(r => h('tr', {},
                  h('td', {}, '借方'),
                  h('td', {}, `${r.e.key} ${choiceMap[r.e.key] || ''}`),
                  h('td', { class: 'right' }, fmtYen(r.e.amount)),
                  h('td', { style: { color: r.ok ? 'var(--ok)' : 'var(--bad)' } }, r.ok ? '○' : '×'),
                )),
                ...credRes.map(r => h('tr', {},
                  h('td', {}, '貸方'),
                  h('td', {}, `${r.e.key} ${choiceMap[r.e.key] || ''}`),
                  h('td', { class: 'right' }, fmtYen(r.e.amount)),
                  h('td', { style: { color: r.ok ? 'var(--ok)' : 'var(--bad)' } }, r.ok ? '○' : '×'),
                )),
              )
            ),
            q.explanation ? h('div', { style: { marginTop: '6px' } }, '💡 ' + q.explanation) : '',
          ));
        });
        const totalQ = dueOnly
          ? allInputs.filter(x => isDue(`s${sec.no}:q${x.q.no}`)).length
          : allInputs.length;
        summary.innerHTML = '';
        summary.append(h('div', { class: 'explanation' },
          h('strong', {}, `結果: ${totalCorrect} / ${totalQ} 完答`),
          h('div', { class: 'muted', style: { marginTop: '4px' } }, '🗓 完答した問のみ次回復習日を更新しました'),
        ));
        recordAnswer(`r-${sec.no}-set`, totalCorrect === totalQ, `過去問・第${sec.no}問`);
      }
    }, '答え合わせ'),
    h('button', {
      class: 'ghost',
      onclick: () => {
        allInputs.forEach(({ q, debSel, debAmt, credSel, credAmt }) => {
          (q.debits || []).forEach((e, i) => { debSel[i].value = e.key; debAmt[i].value = e.amount; });
          (q.credits || []).forEach((e, i) => { credSel[i].value = e.key; credAmt[i].value = e.amount; });
        });
      }
    }, '解答を表示'),
  );
  card.append(summary, actions);
  return card;
}
