import { h } from '../util.js';
import { getHistory, getDaily, getExamScores, getReflections, REFLECTION_TAGS } from '../storage.js';
import { loadAllQuestions } from '../data.js';

export async function render(root) {
  const hist = getHistory();
  const daily = getDaily();
  const all = await loadAllQuestions();
  const exams = getExamScores();

  // カテゴリ別正答率
  const catStats = {};
  all.forEach(q => {
    const cat = q.category || '未分類';
    if (!catStats[cat]) catStats[cat] = { c: 0, w: 0, total: 0, answered: 0 };
    catStats[cat].total++;
    const r = hist[q.id];
    if (r) {
      catStats[cat].c += r.c || 0;
      catStats[cat].w += r.w || 0;
      catStats[cat].answered++;
    }
  });

  root.append(h('h2', {}, '📊 学習統計'));

  // 全体
  const totalC = Object.values(hist).reduce((s, r) => s + (r.c || 0), 0);
  const totalW = Object.values(hist).reduce((s, r) => s + (r.w || 0), 0);
  const overall = totalC + totalW > 0 ? Math.round(totalC / (totalC + totalW) * 100) : 0;
  root.append(
    h('div', { class: 'card' },
      h('div', { class: 'row' },
        statBox('通算解答数', `${totalC + totalW}`),
        statBox('正答数', `${totalC}`, 'var(--accent-2)'),
        statBox('誤答数', `${totalW}`, 'var(--bad)'),
        statBox('通算正答率', `${overall}%`),
      )
    ),
  );

  // 直近14日
  root.append(h('h3', {}, '直近14日の学習量'));
  const today = new Date();
  const rows = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const k = d.toISOString().slice(0, 10);
    rows.push({ k, c: daily[k]?.c || 0, w: daily[k]?.w || 0 });
  }
  const maxN = Math.max(1, ...rows.map(r => r.c + r.w));
  root.append(h('div', { class: 'card' },
    h('div', { class: 'bar-chart' },
      ...rows.map(r => {
        const total = r.c + r.w;
        const wPct = total > 0 ? Math.round(r.c / total * 100) : 0;
        return h('div', { class: 'bar-row' },
          h('div', {}, r.k.slice(5)),
          h('div', { class: 'bar' },
            h('span', { class: 'good', style: { width: `${(total / maxN) * (total > 0 ? wPct / 100 : 0) * 100}%`, float: 'left' } }),
            h('span', { class: 'bad', style: { width: `${(total / maxN) * (total > 0 ? (100 - wPct) / 100 : 0) * 100}%`, float: 'left' } }),
          ),
          h('div', { class: 'right' }, total > 0 ? `${total}問` : '－')
        );
      })
    )
  ));

  // カテゴリ別
  root.append(h('h3', {}, 'カテゴリ別正答率'));
  const cats = Object.entries(catStats).sort((a, b) => b[1].total - a[1].total);
  root.append(h('div', { class: 'card' },
    h('div', { class: 'bar-chart' },
      ...cats.map(([cat, s]) => {
        const total = s.c + s.w;
        const rate = total > 0 ? Math.round(s.c / total * 100) : 0;
        return h('div', { class: 'bar-row' },
          h('div', {}, cat),
          h('div', { class: 'bar' },
            h('span', { class: rate >= 70 ? 'good' : (rate >= 40 ? '' : 'bad'), style: { width: `${rate}%` } })),
          h('div', { class: 'right' }, total > 0 ? `${rate}%` : '未'),
        );
      })
    )
  ));

  // ミス原因タグ集計
  const reflections = getReflections();
  const tagCount = Object.fromEntries(REFLECTION_TAGS.map(t => [t.id, 0]));
  let totalRefl = 0;
  Object.values(reflections).forEach(arr => arr.forEach(r => {
    r.tags.forEach(t => { if (t in tagCount) { tagCount[t]++; totalRefl++; } });
  }));
  if (totalRefl > 0) {
    root.append(h('h3', {}, '🪞 ミスの原因内訳'));
    const maxV = Math.max(1, ...Object.values(tagCount));
    root.append(h('div', { class: 'card' },
      h('p', { class: 'muted' }, `不正解時に記録した原因を集計しています。多い項目 = 学習改善のポイント。`),
      h('div', { class: 'bar-chart' },
        ...REFLECTION_TAGS.map(t => h('div', { class: 'bar-row' },
          h('div', {}, t.label),
          h('div', { class: 'bar' }, h('span', { class: tagCount[t.id] > 0 ? 'bad' : '', style: { width: `${tagCount[t.id] / maxV * 100}%` } })),
          h('div', { class: 'right' }, `${tagCount[t.id]}回`)))
      )
    ));
  }

  // 過去問スコア
  if (exams.length > 0) {
    root.append(h('h3', {}, '過去問演習履歴'));
    root.append(h('div', { class: 'card' },
      h('table', { class: 'journal-table' },
        h('thead', {}, h('tr', {}, h('th', {}, '日時'), h('th', {}, '回'), h('th', { class: 'right' }, '得点'), h('th', { class: 'right' }, '所要'))),
        h('tbody', {},
          ...exams.slice().reverse().map(e => h('tr', {},
            h('td', {}, new Date(e.at).toLocaleString('ja-JP')),
            h('td', {}, e.title),
            h('td', { class: 'right' }, `${e.correct}/${e.total}`),
            h('td', { class: 'right' }, `${Math.floor(e.elapsedMs / 60000)}分`),
          ))
        )
      )
    ));
  }
}

function statBox(label, val, color) {
  return h('div', { style: { flex: 1, textAlign: 'center' } },
    h('div', { class: 'muted' }, label),
    h('div', { style: { fontSize: '22px', fontWeight: 700, color: color || 'var(--fg)' } }, val)
  );
}
