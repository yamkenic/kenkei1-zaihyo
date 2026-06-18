import { h } from '../util.js';
import { getHistory, getDaily, calcStreak, getUnitProgress } from '../storage.js';
import { loadRoadmap } from '../data.js';

export async function render(root) {
  const hist = getHistory();
  const ids = Object.keys(hist);
  const total = ids.length;
  const correct = ids.reduce((s, id) => s + (hist[id].c || 0), 0);
  const wrong   = ids.reduce((s, id) => s + (hist[id].w || 0), 0);
  const reviewCount = ids.filter(id => hist[id].review).length;
  const rate = (correct + wrong) > 0 ? Math.round(correct / (correct + wrong) * 100) : 0;
  const streak = calcStreak();
  const targetDate = new Date('2026-09-13'); // 9月想定（後で設定で変更可）
  const days = Math.max(0, Math.ceil((targetDate - new Date()) / 86400000));

  // ロードマップ進捗＆推奨ユニット
  let recommend = null;
  let roadStats = null;
  try {
    const map = await loadRoadmap();
    const progress = getUnitProgress();
    const allUnits = map.phases.flatMap(p => p.units);
    const done = allUnits.filter(u => progress[u.id]?.status === 'done').length;
    const learning = allUnits.find(u => progress[u.id]?.status === 'learning');
    const nextFresh = allUnits.find(u => !progress[u.id]);
    recommend = learning || nextFresh || null;
    roadStats = { done, total: allUnits.length };
  } catch (e) {}

  root.append(
    h('h2', {}, '建設業経理士1級 財務諸表 対策'),
    h('div', { class: 'card' },
      h('div', { class: 'row' },
        h('div', { style: { flex: 1 } },
          h('div', { class: 'muted' }, '本試験まで（目安）'),
          h('div', { style: { fontSize: '28px', fontWeight: 700 } }, `あと ${days} 日`),
        ),
        h('div', {},
          h('div', { class: 'muted' }, '連続学習'),
          h('div', { style: { fontSize: '24px' } }, `🔥 ${streak} 日`),
        ),
      ),
      h('hr'),
      h('div', { class: 'row' },
        h('div', { style: { flex: 1 } },
          h('div', { class: 'muted' }, '通算正答率'),
          h('div', { style: { fontSize: '22px', fontWeight: 700 } }, `${rate}%`),
          h('div', { class: 'muted' }, `${correct} / ${correct + wrong} 問`),
        ),
        h('div', { style: { flex: 1 } },
          h('div', { class: 'muted' }, '復習待ち'),
          h('div', { style: { fontSize: '22px', fontWeight: 700, color: reviewCount ? 'var(--bad)' : 'var(--fg)' } }, `${reviewCount} 問`),
        ),
      ),
    ),
    recommend ? h('div', { class: 'card recommend-card' },
      h('div', { class: 'muted', style: { fontSize: '12px' } }, '📌 今日の推奨学習'),
      h('div', { style: { fontSize: '18px', fontWeight: 700, marginTop: '4px' } },
        `${recommend.ch} ${recommend.no}　${recommend.title}`),
      h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '2px' } },
        `📕 ネットスクール p.${recommend.ref}`),
      h('div', { class: 'actions', style: { marginTop: '8px' } },
        h('a', { class: 'button', href: `#/unit/${recommend.id}` }, '→ 開く'),
        h('a', { class: 'button ghost', href: '#/roadmap' }, '🗺 ロードマップを見る'),
      ),
    ) : '',
    h('h3', {}, '学習メニュー'),
    h('div', { class: 'grid' },
      tile('�', '学習の進め方ガイド', '初めての方はこちらから', '#/guide'),
      tile('📚', '学習ロードマップ', `全${roadStats?.total || 32}ユニット中 ${roadStats?.done || 0}完了`, '#/roadmap'),
      tile('🖋', '第1問 論述対策', '論点、穴埋め、チェック評価', '#/theory'),
      tile('📝', '一問一答', '理論・基準を素早く確認', '#/quiz'),
      tile('📒', '仕訳ドリル', '建設業会計の仕訳', '#/journal'),
      tile('📑', '穴埋め問題', '財務諸表・基準の穴埋め', '#/fill'),
      tile('🧮', '計算問題', '完成基準・原価計算 等', '#/calc'),
      tile('⏱', '模試（オリジナル）', '本試験形式・タイマー付', '#/exam'),
      tile('🗂', '過去問', '本試験の過去問（自動採点）', '#/past'),
      tile('🎲', 'ランダム計算ドリル', '毎回数値が変わる第4問型', '#/drill'),
      tile('🧾', '第5問 精算表', '決算整理仕訳→P/L・B/S', '#/worksheet'),
      tile('🔁', '復習リスト', '間違えた問題のみ', '#/review'),
      tile('📊', '学習統計', '進捗・正答率グラフ', '#/stats'),
      tile('📖', '用語集', '会計用語リファレンス', '#/glossary'),
    ),
    h('p', { class: 'muted', style: { marginTop: '24px' } },
      '※ 試験日の調整は ',
      h('a', { href: '#/settings' }, '設定'),
      ' から行えます。'
    ),
  );
}

function tile(emoji, label, sub, href) {
  return h('a', { class: 'tile', href },
    h('span', { class: 'emoji' }, emoji),
    h('div', { class: 'label' }, label),
    h('div', { class: 'sub' }, sub),
  );
}
