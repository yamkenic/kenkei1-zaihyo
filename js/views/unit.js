// ユニット詳細：解説枠＋関連問題抽出＋関連テンプレ/精算表/過去問
import { h } from '../util.js';
import { loadRoadmap, loadQuiz, loadJournal, loadFill, loadCalc } from '../data.js';
import { TEMPLATES } from '../templates/calc-templates.js';
import { setUnitStatus, getUnitStatus, getHistory } from '../storage.js';

export async function render(root, ctx = {}) {
  const id = ctx.args && ctx.args[0];
  const map = await loadRoadmap();
  const unit = map.phases.flatMap(p => p.units).find(u => u.id === id);
  if (!unit) {
    root.append(h('div', { class: 'card' }, h('p', {}, 'ユニットが見つかりません。')));
    return;
  }
  const phase = map.phases.find(p => p.units.includes(unit));
  const status = getUnitStatus(unit.id);

  // 関連問題を集める
  const [quiz, journal, fill, calc] = await Promise.all([loadQuiz(), loadJournal(), loadFill(), loadCalc()]);
  const related = pickRelated(unit, [
    ...quiz.map(q => ({ ...q, _type: 'quiz' })),
    ...journal.map(q => ({ ...q, _type: 'journal' })),
    ...fill.map(q => ({ ...q, _type: 'fill' })),
    ...calc.map(q => ({ ...q, _type: 'calc' })),
  ]);
  const hist = getHistory();
  const stats = related.reduce((acc, q) => {
    const h = hist[q.id];
    if (h && (h.c + h.w) > 0) {
      acc.attempted++;
      if (h.c > 0) acc.correct++;
    }
    return acc;
  }, { attempted: 0, correct: 0 });

  // ヘッダ
  root.append(
    h('div', { class: 'muted', style: { marginBottom: '4px' } },
      h('a', { href: '#/roadmap' }, '← ロードマップへ戻る'),
    ),
    h('h2', { style: { margin: '4px 0' } }, `${unit.ch} ${unit.no}　${unit.title}`),
    h('div', { class: 'muted' }, phase.title,
      h('span', { style: { marginLeft: '8px' } }, `📕 ネットスクール p.${unit.ref}`),
    ),
  );

  // 解説枠（後日埋めるテンプレ）
  root.append(
    h('div', { class: 'card unit-notes' },
      h('h3', { style: { marginTop: 0 } }, '📖 要点メモ'),
      h('p', { class: 'muted' },
        'このユニットの要点を自分の言葉でまとめましょう。',
        h('br'),
        '※ アプリには現時点で解説本文を持たせていません。ネットスクール本文（p.', unit.ref, '）を読み、ポイントを下のメモ欄に書き出すと記憶に残ります。',
      ),
      noteArea(unit.id),
    ),
  );

  // ステータス操作
  root.append(
    h('div', { class: 'card' },
      h('h3', { style: { marginTop: 0 } }, '🏷 学習ステータス'),
      h('div', { class: 'actions' },
        statusButton(unit.id, status, 'learning', '📖 学習中にする'),
        statusButton(unit.id, status, 'done',     '✅ 完了にする'),
        statusButton(unit.id, status, 'none',     '↺ リセット'),
      ),
      h('div', { class: 'muted', style: { marginTop: '6px' } }, '現在：' + statusLabel(status)),
    ),
  );

  // 関連リソース
  const resources = h('div', { class: 'card' },
    h('h3', { style: { marginTop: 0 } }, '🎯 このユニットの演習'),
    h('div', { class: 'muted', style: { marginBottom: '6px' } },
      `紐づく問題：${related.length} 問　／　着手 ${stats.attempted} 問　／　正解実績 ${stats.correct} 問`),
  );

  // 計算テンプレ
  const tplKeys = (map.links.calcTemplates && map.links.calcTemplates[unit.id]) || [];
  if (tplKeys.length) {
    resources.append(h('h4', { class: 'res-h' }, '🎲 ランダム計算ドリル'));
    tplKeys.forEach(k => {
      const t = TEMPLATES[k];
      if (!t) return;
      resources.append(h('a', { class: 'res-link', href: `#/drill/${k}` }, '→ ' + t.label));
    });
  }
  // 精算表
  const wsKeys = (map.links.worksheets && map.links.worksheets[unit.id]) || [];
  if (wsKeys.length) {
    resources.append(h('h4', { class: 'res-h' }, '🧾 精算表演習'));
    wsKeys.forEach(k => resources.append(h('a', { class: 'res-link', href: `#/worksheet/${k}` }, '→ 精算表セット ' + k)));
  }
  // 過去問
  const pastRefs = (map.links.pastSets && map.links.pastSets[unit.id]) || [];
  if (pastRefs.length) {
    resources.append(h('h4', { class: 'res-h' }, '🗂 過去問'));
    pastRefs.forEach(p => resources.append(
      h('a', { class: 'res-link', href: `#/past/${p.set}` }, `→ ${p.set} 第${p.section}問`),
    ));
  }
  // 第1問論述論点
  const theoryIds = (map.links.theory && map.links.theory[unit.id]) || [];
  if (theoryIds.length) {
    resources.append(h('h4', { class: 'res-h' }, '🖋 第1問 論述対策'));
    theoryIds.forEach(tid => resources.append(
      h('a', { class: 'res-link', href: `#/theory/${tid}` }, `→ ${tid}`),
    ));
  }

  // 関連問題一覧
  if (related.length) {
    resources.append(h('h4', { class: 'res-h' }, '✏ 関連する一問一答・仕訳・穴埋め・計算（タグ自動抽出）'));
    const types = groupBy(related, q => q._type);
    Object.entries(types).forEach(([type, arr]) => {
      const route = typeRoute(type);
      resources.append(
        h('div', { class: 'unit-q-group' },
          h('strong', {}, typeLabel(type) + ` (${arr.length})`),
          ' — ',
          h('a', { href: route }, `${typeLabel(type)} を開く`),
          h('ul', { class: 'unit-q-list' },
            ...arr.slice(0, 6).map(q => h('li', {}, truncate(q.question || q.text || q.title || q.id, 60))),
          ),
          arr.length > 6 ? h('div', { class: 'muted', style: { fontSize: '12px' } }, `他 ${arr.length - 6} 問`) : '',
        ),
      );
    });
  } else {
    resources.append(h('p', { class: 'muted' }, 'タグ一致する既存問題は見つかりませんでした（タグ未付与の可能性）。'));
  }
  root.append(resources);
}

function statusButton(id, current, target, label) {
  const isActive = current === target;
  return h('button', {
    class: isActive ? 'success' : 'ghost',
    onclick: () => { setUnitStatus(id, target); location.reload(); },
  }, label);
}

function statusLabel(s) {
  return s === 'done' ? '✅ 完了' : s === 'learning' ? '📖 学習中' : '🆕 未着手';
}

function noteArea(unitId) {
  const KEY = 'kenkei1zh:unitNote:' + unitId;
  const ta = h('textarea', {
    class: 'unit-note-ta',
    placeholder: '・要点1\n・要点2\n・自分が引っかかったところ',
  });
  ta.value = localStorage.getItem(KEY) || '';
  let timer = null;
  ta.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => localStorage.setItem(KEY, ta.value), 400);
  });
  return ta;
}

// タグマッチ：unit.tags と問題の category/tags/question(部分一致)
function pickRelated(unit, all) {
  const keys = (unit.tags || []).concat([unit.title]);
  return all.filter(q => {
    const hay = [q.category, ...(q.tags || []), q.question || q.text || ''].join(' ').toLowerCase();
    return keys.some(k => hay.includes(k.toLowerCase()));
  });
}

function groupBy(arr, fn) {
  return arr.reduce((acc, x) => { const k = fn(x); (acc[k] = acc[k] || []).push(x); return acc; }, {});
}
function typeLabel(t) { return ({ quiz: '一問一答', journal: '仕訳', fill: '穴埋め', calc: '計算' })[t] || t; }
function typeRoute(t) { return '#/' + t; }
function truncate(s, n) { return s && s.length > n ? s.slice(0, n) + '…' : (s || ''); }
