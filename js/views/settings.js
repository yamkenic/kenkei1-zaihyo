import { h, toast } from '../util.js';
import { getSettings, saveSettings, resetAll } from '../storage.js';

export async function render(root) {
  const s = getSettings();
  root.append(h('h2', {}, '⚙ 設定'));

  const shuffleEl = h('input', { type: 'checkbox' });
  shuffleEl.checked = s.shuffleChoices;
  const explEl = h('input', { type: 'checkbox' });
  explEl.checked = s.showExplanationImmediately;
  const timeEl = h('input', { type: 'number', min: '10', max: '180' });
  timeEl.value = s.examTimeMin;

  root.append(
    h('div', { class: 'card' },
      h('h3', { style: { marginTop: 0 } }, '出題'),
      h('label', {}, h('span', {}, shuffleEl), ' 選択肢の順番をシャッフルする'),
      h('label', {}, h('span', {}, explEl), ' 解答直後に解説を表示する'),
      h('label', {}, '過去問演習の制限時間（分）'),
      timeEl,
      h('div', { class: 'actions' },
        h('button', { onclick: () => {
          saveSettings({
            shuffleChoices: shuffleEl.checked,
            showExplanationImmediately: explEl.checked,
            examTimeMin: Number(timeEl.value) || 90,
          });
          toast('保存しました');
        }}, '保存'),
      )
    ),
    h('div', { class: 'card' },
      h('h3', { style: { marginTop: 0 } }, 'データ管理'),
      h('p', { class: 'muted' }, '学習履歴・統計はこの端末のブラウザに保存されます。'),
      h('div', { class: 'actions' },
        h('button', { class: 'ghost', onclick: () => {
          const data = {};
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k.startsWith('kenkei1zh:')) data[k] = localStorage.getItem(k);
          }
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = `kenkei1zh-backup-${new Date().toISOString().slice(0,10)}.json`;
          a.click(); URL.revokeObjectURL(url);
        }}, 'バックアップを書き出す'),
        h('label', { class: 'btn ghost', style: { cursor: 'pointer' } }, '📥 復元',
          h('input', { type: 'file', accept: '.json', style: { display: 'none' }, onchange: async (e) => {
            const file = e.target.files[0]; if (!file) return;
            try {
              const data = JSON.parse(await file.text());
              for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
              toast('復元しました'); setTimeout(() => location.reload(), 800);
            } catch { toast('復元に失敗しました'); }
          }})
        ),
        h('button', { class: 'danger', onclick: () => {
          if (confirm('全ての学習履歴・設定を削除します。よろしいですか？')) {
            resetAll(); toast('リセットしました'); setTimeout(() => location.reload(), 600);
          }
        }}, '全データをリセット'),
      )
    ),
    h('div', { class: 'card' },
      h('h3', { style: { marginTop: 0 } }, 'このアプリについて'),
      h('p', { class: 'muted' },
        '建設業経理士1級「財務諸表」科目の試験対策用 PWA です。',
        h('br'),
        '問題データは ',
        h('code', {}, 'data/*.json'),
        ' を編集することで追加・差し替え可能です。'),
    )
  );
}
