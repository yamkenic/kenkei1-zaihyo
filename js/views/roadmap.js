// ロードマップ：6 Phase / 32 ユニットの全体マップを表示
import { h } from '../util.js';
import { loadRoadmap } from '../data.js';
import { getUnitProgress } from '../storage.js';

export async function render(root) {
  const map = await loadRoadmap();
  const progress = getUnitProgress();
  const allUnits = map.phases.flatMap(p => p.units);
  const done = allUnits.filter(u => progress[u.id]?.status === 'done').length;
  const learning = allUnits.filter(u => progress[u.id]?.status === 'learning').length;
  const total = allUnits.length;
  const pct = Math.round(done / total * 100);

  root.append(
    h('h2', {}, '📚 学習ロードマップ'),
    h('div', { class: 'card srs-banner' },
      h('div', { class: 'row' },
        statBox('全ユニット', total),
        statBox('✅ 完了', done, 'var(--ok)'),
        statBox('📖 学習中', learning, 'var(--warn)'),
        statBox('🆕 未着手', total - done - learning),
      ),
      h('div', { class: 'progress', style: { marginTop: '8px' } },
        h('span', { style: { width: pct + '%' } }),
      ),
      h('div', { class: 'muted', style: { marginTop: '4px' } }, `進捗 ${pct}%`),
    ),
    h('div', { class: 'muted', style: { margin: '8px 0' } },
      '参照書籍：', map.source),
  );

  map.phases.forEach(ph => {
    const phUnits = ph.units;
    const phDone = phUnits.filter(u => progress[u.id]?.status === 'done').length;
    const phPct = Math.round(phDone / phUnits.length * 100);

    const card = h('div', { class: 'card phase-card', style: { borderLeft: `4px solid ${ph.color}` } });
    card.append(
      h('h3', { style: { margin: '0 0 4px' } }, ph.title),
      h('div', { class: 'muted', style: { marginBottom: '8px' } }, ph.description),
      h('div', { class: 'progress' }, h('span', { style: { width: phPct + '%', background: ph.color } })),
      h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '4px' } }, `${phDone} / ${phUnits.length} 完了`),
      h('div', { class: 'unit-list' },
        ...phUnits.map(u => {
          const st = progress[u.id]?.status || 'none';
          const icon = st === 'done' ? '✅' : st === 'learning' ? '📖' : '⚪';
          return h('a', { class: 'unit-chip unit-' + st, href: `#/unit/${u.id}` },
            h('span', { class: 'unit-icon' }, icon),
            h('span', { class: 'unit-title' }, `${u.ch} ${u.no}　${u.title}`),
            h('span', { class: 'unit-ref muted' }, `p.${u.ref}`),
          );
        }),
      ),
    );
    root.append(card);
  });
}

function statBox(label, value, color) {
  return h('div', { style: { flex: 1, minWidth: '80px' } },
    h('div', { class: 'muted', style: { fontSize: '12px' } }, label),
    h('div', { style: { fontSize: '20px', fontWeight: 700, color: color || 'var(--fg)' } }, String(value)),
  );
}
