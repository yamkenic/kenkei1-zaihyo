// ユーティリティ関数群
import { REFLECTION_TAGS, recordReflection } from './storage.js';

export const $ = (sel, ctx = document) => ctx.querySelector(sel);
export const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick(arr, n) {
  return shuffle(arr).slice(0, n);
}

export function fmtYen(n) {
  if (n == null || isNaN(n)) return '';
  return Number(n).toLocaleString('ja-JP');
}

export function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function daysBetween(aKey, bKey) {
  const a = new Date(aKey), b = new Date(bKey);
  return Math.round((b - a) / 86400000);
}

let toastTimer;
export function toast(msg, ms = 2000) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// 文字列比較（全角半角・空白を正規化）
export function normalizeAnswer(s) {
  return String(s ?? '')
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
    .replace(/[、，]/g, ',')
    .replace(/\s+/g, '')
    .trim()
    .toLowerCase();
}

export function compareAnswer(user, correct) {
  return normalizeAnswer(user) === normalizeAnswer(correct);
}

// 「💡 アプローチ」「🔍 ヒント」共通UIブロック
// q: 問題オブジェクト（keyPoint, approach[], hints[]を持ち得る）
// 返り値: HTMLElement（カードに append して使う）
export function thinkingAidsBlock(q) {
  const wrap = h('div', { class: 'aids' });
  if (q.keyPoint) {
    wrap.append(h('div', { class: 'key-point' },
      h('span', { class: 'kp-icon' }, '🎯'),
      h('span', { class: 'kp-label' }, '論点：'),
      h('span', {}, q.keyPoint)));
  }

  const btnRow = h('div', { class: 'aids-buttons' });
  let approachOpen = false;
  let approachBox = null;
  if (q.approach && q.approach.length) {
    const aBtn = h('button', { class: 'ghost small', onclick: () => {
      approachOpen = !approachOpen;
      if (approachOpen) {
        approachBox = h('div', { class: 'approach-box' },
          h('div', { class: 'aids-title' }, '💡 アプローチ（この型の解き方）'),
          h('ol', {}, ...q.approach.map(s => h('li', {}, s)))
        );
        wrap.append(approachBox);
        aBtn.textContent = '💡 アプローチを閉じる';
      } else {
        if (approachBox) approachBox.remove();
        aBtn.textContent = '💡 アプローチを見る';
      }
    } }, '💡 アプローチを見る');
    btnRow.append(aBtn);
  }
  if (q.hints && q.hints.length) {
    let revealed = 0;
    const hintsBox = h('div', { class: 'hints-box', style: { display: 'none' } });
    const hBtn = h('button', { class: 'ghost small', onclick: () => {
      if (revealed >= q.hints.length) return;
      revealed++;
      hintsBox.style.display = 'block';
      hintsBox.append(h('div', { class: 'hint-item' },
        h('span', { class: 'hint-num' }, `ヒント${revealed}`),
        h('span', {}, q.hints[revealed - 1])
      ));
      hBtn.textContent = revealed >= q.hints.length
        ? `🔍 ヒント全て表示済 (${revealed}/${q.hints.length})`
        : `🔍 次のヒント (${revealed}/${q.hints.length})`;
      if (revealed >= q.hints.length) hBtn.disabled = true;
    } }, `🔍 ヒントを開く (0/${q.hints.length})`);
    btnRow.append(hBtn);
    wrap.append(hintsBox);
  }
  if (btnRow.children.length) wrap.prepend(btnRow);
  return wrap;
}

// 振り返りタグ入力UI（不正解時のみ呼び出す想定）
export function reflectionBlock(qid) {
  const wrap = h('div', { class: 'reflection-box' });
  wrap.append(h('div', { class: 'aids-title' }, '🪞 なぜ間違えた？（タップして記録）'));
  const checks = {};
  const row = h('div', { class: 'reflection-tags' });
  REFLECTION_TAGS.forEach(t => {
    const lbl = h('label', { class: 'rtag', title: t.desc },
      (checks[t.id] = h('input', { type: 'checkbox', value: t.id })),
      h('span', {}, t.label));
    row.append(lbl);
  });
  wrap.append(row);
  const status = h('span', { class: 'muted', style: { marginLeft: '8px' } });
  wrap.append(h('div', { class: 'actions', style: { marginTop: '8px' } },
    h('button', { class: 'secondary small', onclick: () => {
      const tags = Object.entries(checks).filter(([, el]) => el.checked).map(([id]) => id);
      if (tags.length === 0) { status.textContent = '1つ以上選んでください'; return; }
      recordReflection(qid, tags);
      status.textContent = '✓ 記録しました';
      Object.values(checks).forEach(c => c.disabled = true);
    } }, '記録'),
    status,
  ));
  return wrap;
}

// 選択肢別解説（choiceExplanations[i] を表示）
export function choiceExplanationsBlock(q, selectedIdx) {
  if (!q.choiceExplanations || !q.choiceExplanations.length) return null;
  const wrap = h('div', { class: 'choice-expl' });
  wrap.append(h('div', { class: 'aids-title' }, '🧐 各選択肢の検討'));
  const list = h('ul', { class: 'choice-expl-list' });
  q.choiceExplanations.forEach((txt, i) => {
    const isCorrect = i === q.answer;
    const isPicked  = i === selectedIdx;
    list.append(h('li', { class: 'ce-item' + (isCorrect ? ' correct' : '') + (isPicked && !isCorrect ? ' picked-wrong' : '') },
      h('span', { class: 'ce-mark' }, isCorrect ? '◯' : (isPicked ? '✗' : '△')),
      h('span', { class: 'ce-text' },
        h('strong', {}, `${String.fromCharCode(0x2460 + i)} ${q.choices[i]}`),
        h('div', { class: 'ce-body' }, txt)
      )
    ));
  });
  wrap.append(list);
  return wrap;
}

// 関連用語ブロック
export function relatedTermsBlock(q) {
  if (!q.relatedTerms || !q.relatedTerms.length) return null;
  return h('div', { class: 'related-terms' },
    h('span', { class: 'muted' }, '📖 関連用語：'),
    ...q.relatedTerms.map((t, i) => [
      i > 0 ? document.createTextNode('、') : null,
      h('a', { href: `#/glossary?q=${encodeURIComponent(t)}` }, t)
    ].filter(Boolean)).flat()
  );
}
