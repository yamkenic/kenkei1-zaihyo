// テンプレ問題庫：第4問形式のパラメトリック計算問題を直接ドリル
import { h, fmtYen } from '../util.js';
import { TEMPLATES } from '../templates/calc-templates.js';
import { recordSrsResult, getSrs } from '../storage.js';

export async function render(root, ctx = {}) {
  const tplKey = ctx.args && ctx.args[0];
  if (!tplKey) return renderIndex(root);
  const tpl = TEMPLATES[tplKey];
  if (!tpl) {
    root.append(h('div', { class: 'card' }, h('p', {}, 'テンプレートが見つかりません。')));
    return;
  }
  renderDrill(root, tplKey, tpl);
}

function renderIndex(root) {
  const items = Object.entries(TEMPLATES);
  const srsAll = getSrs();
  root.append(
    h('h2', {}, '🎲 ランダム計算ドリル'),
    h('div', { class: 'card' },
      h('p', {}, '第4問形式の計算問題を「数値を毎回ランダム」で出題します。'),
      h('p', { class: 'muted' }, '答えを暗記するのではなく、解法ステップを覚えるトレーニング。連続正解で次回出題が伸びます（SRS）。'),
    ),
    h('div', { class: 'grid' },
      ...items.map(([key, tpl]) => {
        const rec = srsAll[`drill:${key}:tpl`];
        const stage = rec?.stage ?? -1;
        const stageLabel = stage < 0 ? '未学習' : `習熟Lv ${stage + 1}`;
        return h('a', { class: 'tile', href: `#/drill/${key}` },
          h('span', { class: 'emoji' }, '🎲'),
          h('div', { class: 'label' }, tpl.label),
          h('div', { class: 'sub' }, stageLabel + (rec?.due ? `・次回 ${rec.due}` : '')),
        );
      }),
    ),
  );
}

function renderDrill(root, key, tpl) {
  root.append(
    h('h2', {}, '🎲 ' + tpl.label),
    h('p', {},
      h('a', { href: '#/drill' }, '← テンプレ一覧へ戻る'),
    ),
  );
  const container = h('div');
  root.append(container);

  const state = { instance: tpl.generate() };

  function rebuild() {
    container.innerHTML = '';
    const card = h('div', { class: 'card' });
    container.append(card);

    const preambleEl = h('pre', { class: 'past-preamble' }, state.instance.preamble);
    const formBox = h('div', { class: 'past-calc-form' });
    const result = h('div');
    const inputs = [];

    state.instance.fields.forEach((f, i) => {
      const id = `drill-${key}-${i}-${Math.random().toString(36).slice(2, 7)}`;
      const labelEl = h('label', { for: id }, f.label);
      const input = h('input', { type: 'number', id, placeholder: '0', inputmode: 'numeric' });
      inputs.push(input);
      formBox.append(labelEl, input);
    });

    const actions = h('div', { class: 'actions' },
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
          // SRS：全問正解で1ステップ進む
          recordSrsResult(`drill:${key}:tpl`, okCount === total);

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
            ...rows.filter(r => r.f.formula).map(r =>
              h('div', { class: 'formula-box' },
                h('strong', {}, '💡 ' + r.f.label + '：'),
                h('div', {}, r.f.formula),
              )
            ),
            h('div', { class: 'muted', style: { marginTop: '6px' } },
              okCount === total
                ? '🎉 全問正解！次回出題間隔が伸びました。'
                : '✏️ 解法を確認して再挑戦しましょう。'),
          ));
        }
      }, '答え合わせ'),
      h('button', {
        class: 'ghost',
        onclick: () => state.instance.fields.forEach((f, i) => { inputs[i].value = f.answer; })
      }, '解答を表示'),
      h('button', {
        class: 'ghost',
        onclick: () => {
          state.instance = tpl.generate();
          rebuild();
        }
      }, '🎲 次の問題（数値変更）'),
    );

    card.append(preambleEl, formBox, result, actions);
  }

  rebuild();
}
