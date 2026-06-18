// 第1問（論述）対策ビュー
// 一覧 / 論点詳細（3モード：要点・穴埋め・チェックリスト自己採点）
import { h } from '../util.js';
import { loadTheory } from '../data.js';
import { recordAnswer, recordSrsResult, getSrs, getSrsStats } from '../storage.js';

export async function render(root, ctx = {}) {
  const id = ctx.args && ctx.args[0];
  const list = await loadTheory();
  if (!id) return renderIndex(root, list);
  const t = list.find(x => x.id === id);
  if (!t) {
    root.append(h('div', { class: 'card' }, h('p', {}, '論点が見つかりません。')));
    return;
  }
  renderTopic(root, t);
}

function renderIndex(root, list) {
  const keys = list.flatMap(t => [`theory:${t.id}:fill`, `theory:${t.id}:check`]);
  const stats = getSrsStats('', keys);

  root.append(
    h('h2', {}, '🖋 第1問（論述）対策'),
    h('div', { class: 'card srs-banner' },
      h('p', {}, '論述問題は「合格答案の絶対的な型」が存在しません。本アプリでは次の3アプローチで攻めます。'),
      h('ul', { style: { margin: '4px 0 4px 18px' } },
        h('li', {}, '📚 要点：論点ごとの定義・根拠・具体例・留意点'),
        h('li', {}, '✏ 穴埋め：暗誦すべきキーフレーズを穴あきで確認'),
        h('li', {}, '✅ チェックリスト自己採点：書くべきキーワードを含めたか自己判定'),
      ),
      h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '4px' } },
        '※ 論述は最終的に「紙に手書き」で訓練するのが必須です。本アプリは論点想起と構成練習のための補助ツールと位置付けてください。'),
    ),
    h('div', { class: 'grid' },
      ...list.map(t => {
        const srs = getSrs();
        const fillRec = srs[`theory:${t.id}:fill`];
        const checkRec = srs[`theory:${t.id}:check`];
        const stage = Math.max(fillRec?.stage ?? -1, checkRec?.stage ?? -1);
        const stageLabel = stage < 0 ? '🆕 未着手' : `習熟Lv ${stage + 1}`;
        return h('a', { class: 'tile', href: `#/theory/${t.id}` },
          h('span', { class: 'emoji' }, '🖋'),
          h('div', { class: 'label' }, t.title),
          h('div', { class: 'sub' },
            `📏${t.lengthLimit || 300}字　`,
            t.category + '・p.' + t.ref,
            t.pastUsedIn?.length ? '　🗓 ' + t.pastUsedIn.join('・') : '',
            '　' + stageLabel,
          ),
        );
      }),
    ),
  );
}

function renderTopic(root, t) {
  root.append(
    h('div', { class: 'muted', style: { marginBottom: '4px' } },
      h('a', { href: '#/theory' }, '← 論点一覧へ戻る'),
    ),
    h('h2', { style: { margin: '4px 0' } }, '🖋 ' + t.title),
    h('div', { class: 'muted' },
      t.category + '・📕 p.' + t.ref,
      t.pastUsedIn?.length ? '　🗓 過去出題：' + t.pastUsedIn.join('・') : '',
    ),
  );

  // タブ
  const tabBar = h('div', { class: 'theory-tabs' });
  const body = h('div');
  root.append(tabBar, body);

  const tabs = [
    { id: 'summary', label: '📚 要点・骨子', render: () => renderSummary(t) },
    { id: 'fill',    label: '✏ 穴埋め',     render: () => renderFill(t) },
    { id: 'check',   label: '✅ チェックリスト自己採点', render: () => renderCheck(t) },
  ];
  let active = 'summary';
  function rebuild() {
    tabBar.innerHTML = '';
    tabs.forEach(tab => {
      tabBar.append(h('button', {
        class: 'theory-tab' + (tab.id === active ? ' active' : ''),
        onclick: () => { active = tab.id; rebuild(); },
      }, tab.label));
    });
    body.innerHTML = '';
    body.append(tabs.find(x => x.id === active).render());
  }
  rebuild();
}

// === 要点・骨子 ===
function renderSummary(t) {
  const card = h('div', { class: 'card' });
  const limit = t.lengthLimit || 300;
  const frameSum = t.frame.reduce((s, f) => s + (f.target || 0), 0);
  card.append(
    h('div', { class: 'theory-limit-badge' },
      h('strong', {}, `📏 解答字数：${limit}字以内`),
      h('span', { class: 'muted', style: { marginLeft: '8px', fontSize: '12px' } },
        `（フレーム合計目安：約${frameSum}字）`),
    ),
    h('h3', { style: { marginTop: '12px' } }, '概要'),
    h('p', {}, t.summary),
    h('h3', {}, `答案フレーム（${limit}字構成の目安）`),
    h('table', { class: 'past-answer-table' },
      h('thead', {}, h('tr', {},
        h('th', {}, 'ブロック'),
        h('th', { class: 'right' }, '目安字数'),
        h('th', {}, 'ガイド'),
      )),
      h('tbody', {}, ...t.frame.map(f => h('tr', {},
        h('td', {}, f.label),
        h('td', { class: 'right' }, f.target + '字'),
        h('td', {}, f.guide),
      ))),
    ),
    h('h3', {}, '必須キーワード（含めるべき要素）'),
    h('ul', { style: { margin: '4px 0 0 18px' } },
      ...t.keywords.map(k => h('li', {},
        k.must ? h('strong', {}, '【必須】 ') : h('span', { class: 'muted' }, '【加点】 '),
        k.term,
      )),
    ),
    h('details', { style: { marginTop: '12px' } },
      h('summary', {}, '📝 模範答案例（クリックで開く）'),
      h('pre', { class: 'past-preamble', style: { whiteSpace: 'pre-wrap' } }, t.modelAnswer),
      h('div', { class: 'muted', style: { fontSize: '12px' } },
        `※ 一例。同じ内容を自分の言葉で${limit}字以内に再構成できることを目指す。`),
    ),
  );
  return card;
}

// === 穴埋め ===
function renderFill(t) {
  const wrap = h('div');
  if (!t.fillExercises || !t.fillExercises.length) {
    wrap.append(h('div', { class: 'card' }, h('p', { class: 'muted' }, '穴埋め問題はまだ登録されていません。')));
    return wrap;
  }
  t.fillExercises.forEach(ex => {
    const card = h('div', { class: 'card' });
    const inputs = {};
    // ①〜⑩ を input に置換
    const parts = ex.text.split(/(【[①-⑩]】)/g);
    const para = h('p', { class: 'q-text' });
    parts.forEach(p => {
      const m = p.match(/【([①-⑩])】/);
      if (m) {
        const idx = '①②③④⑤⑥⑦⑧⑨⑩'.indexOf(m[1]) + 1;
        const inp = h('input', { type: 'text', class: 'fill-input', size: 14, placeholder: `${m[1]}` });
        inputs[idx] = inp;
        para.append(inp);
      } else {
        para.append(p);
      }
    });
    card.append(para);

    const result = h('div');
    card.append(h('div', { class: 'actions' },
      h('button', {
        onclick: () => {
          let okCount = 0;
          ex.blanks.forEach(b => {
            const v = (inputs[b.no]?.value || '').trim();
            const ok = normalize(v) === normalize(b.answer);
            inputs[b.no].classList.remove('past-ok', 'past-ng');
            inputs[b.no].classList.add(ok ? 'past-ok' : 'past-ng');
            if (ok) okCount++;
          });
          const all = ex.blanks.length;
          recordSrsResult(`theory:${t.id}:fill`, okCount === all);
          recordAnswer(ex.id, okCount === all, '論述・穴埋め');
          result.innerHTML = '';
          result.append(h('div', { class: 'explanation' },
            h('strong', {}, `結果: ${okCount} / ${all}`),
            h('table', { class: 'past-answer-table' },
              h('thead', {}, h('tr', {}, h('th', {}, '番号'), h('th', {}, '正解'), h('th', {}, 'あなた'))),
              h('tbody', {}, ...ex.blanks.map(b => h('tr', {},
                h('td', {}, '①②③④⑤⑥⑦⑧⑨⑩'[b.no - 1]),
                h('td', {}, b.answer),
                h('td', {}, (inputs[b.no]?.value || '').trim() || '-'),
              ))),
            ),
          ));
        }
      }, '答え合わせ'),
      h('button', {
        class: 'ghost',
        onclick: () => ex.blanks.forEach(b => { inputs[b.no].value = b.answer; })
      }, '解答を表示'),
    ));
    card.append(result);
    wrap.append(card);
  });
  return wrap;
}

// === チェックリスト自己採点 ===
function renderCheck(t) {
  const card = h('div', { class: 'card' });
  const limit = t.lengthLimit || 300;
  card.append(
    h('div', { class: 'theory-limit-badge' },
      h('strong', {}, `📏 解答字数：${limit}字以内`),
    ),
    h('p', { style: { marginTop: '10px' } },
      h('strong', {}, t.title), ' について答案を作成してください。'),
    h('p', { class: 'muted' },
      `※ 推奨：制限時間 ${limit <= 200 ? '5' : '8'} 分。下のテキスト欄に書くか、紙に書いてからキーワード自己採点を行います。`),
  );

  // 答案入力欄＋字数カウンタ（任意）
  const NOTE_KEY = `kenkei1zh:theoryAnswer:${t.id}`;
  const ta = h('textarea', { class: 'theory-answer-ta', placeholder: `${limit}字以内で記述...` });
  ta.value = localStorage.getItem(NOTE_KEY) || '';
  const counter = h('div', { class: 'muted theory-counter' });
  function refreshCount() {
    const n = ta.value.length;
    const over = n > limit;
    counter.textContent = `${n} / ${limit} 字` + (over ? '（超過）' : '');
    counter.style.color = over ? 'var(--bad)' : 'var(--fg-dim)';
  }
  let timer = null;
  ta.addEventListener('input', () => {
    refreshCount();
    clearTimeout(timer);
    timer = setTimeout(() => localStorage.setItem(NOTE_KEY, ta.value), 400);
  });
  refreshCount();
  card.append(ta, counter);

  // キーワードチェックリスト
  card.append(h('h3', { style: { marginTop: '14px' } }, '✅ キーワード自己採点'));
  const checks = t.keywords.map((k, i) => ({ ...k, _idx: i, _checked: false }));
  const list = h('div', { class: 'check-list' });
  function refresh() {
    list.innerHTML = '';
    checks.forEach((k) => {
      list.append(h('label', { class: 'check-row' + (k.must ? ' must' : '') },
        h('input', {
          type: 'checkbox',
          checked: k._checked ? 'checked' : null,
          onchange: (ev) => { k._checked = ev.target.checked; refreshScore(); },
        }),
        h('span', {}, k.must ? '【必須】 ' : '【加点】 '),
        h('span', {}, k.term),
      ));
    });
  }
  // 自動チェック（答案文中にキーワードが含まれているかを部分一致で判定）
  const autoBtn = h('button', { class: 'ghost', onclick: () => {
    const txt = ta.value;
    checks.forEach(k => {
      // 「・」「（）」等を除去して大まかに含むか判定
      const core = k.term.replace(/[（）・、。\s]/g, '').slice(0, 6); // 先頭6字を判定キー
      if (core && txt.includes(core)) k._checked = true;
    });
    refresh(); refreshScore();
  } }, '🔍 答案からキーワード自動チェック');
  card.append(autoBtn);

  const scoreBox = h('div', { class: 'check-score' });
  function refreshScore() {
    const mustTotal = checks.filter(c => c.must).length;
    const mustGot   = checks.filter(c => c.must && c._checked).length;
    const optTotal  = checks.filter(c => !c.must).length;
    const optGot    = checks.filter(c => !c.must && c._checked).length;
    // 配点：問1=300字なら12点／問2=200字なら8点を仮配点
    const allocated = limit >= 300 ? 12 : 8;
    const mustPt = mustTotal ? Math.round(mustGot / mustTotal * (allocated * 0.7)) : 0;
    const optPt  = optTotal  ? Math.round(optGot  / optTotal  * (allocated * 0.3))  : 0;
    const total  = mustPt + optPt;
    scoreBox.innerHTML = '';
    scoreBox.append(
      h('div', { style: { fontSize: '13px' } },
        `必須キーワード ${mustGot}/${mustTotal}（${mustPt}点）　加点キーワード ${optGot}/${optTotal}（${optPt}点）`),
      h('div', { style: { fontSize: '24px', fontWeight: 700, color: 'var(--accent)' } },
        `自己採点：${total} / ${allocated} 点`),
      h('div', { class: 'muted', style: { fontSize: '12px' } },
        '※ 配点は便宜上の試算です。実際の本試験採点とは異なります。'),
    );
  }
  refresh();
  refreshScore();
  card.append(list, scoreBox);

  card.append(h('div', { class: 'actions', style: { marginTop: '8px' } },
    h('button', {
      onclick: () => {
        const mustTotal = checks.filter(c => c.must).length;
        const mustGot   = checks.filter(c => c.must && c._checked).length;
        const passed = mustGot === mustTotal;
        recordSrsResult(`theory:${t.id}:check`, passed);
        recordAnswer(`theory:${t.id}:check`, passed, '論述・チェック');
        alert(passed
          ? '✅ 必須キーワード全クリア！次回出題間隔が伸びました。'
          : '⚠ 必須キーワードに不足があります。再度書いてみましょう。');
      }
    }, '採点を確定（SRSに記録）'),
    h('button', {
      class: 'ghost',
      onclick: () => { checks.forEach(c => c._checked = false); refresh(); refreshScore(); }
    }, 'チェックリセット'),
    h('button', {
      class: 'ghost',
      onclick: () => { ta.value = ''; localStorage.removeItem(NOTE_KEY); refreshCount(); }
    }, '答案クリア'),
  ));

  return card;
}

function normalize(s) {
  return (s || '').replace(/\s+/g, '').replace(/[（）()]/g, '');
}
