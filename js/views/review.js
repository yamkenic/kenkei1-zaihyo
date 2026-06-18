import { h } from '../util.js';
import { loadAllQuestions } from '../data.js';
import { getHistory, setReview } from '../storage.js';

export async function render(root) {
  const hist = getHistory();
  const all = await loadAllQuestions();
  const reviewIds = Object.keys(hist).filter(id => hist[id].review);
  const items = all.filter(q => reviewIds.includes(q.id));

  root.append(h('h2', {}, '🔁 復習リスト'));

  if (items.length === 0) {
    root.append(h('div', { class: 'card' },
      h('p', {}, '復習が必要な問題はありません。'),
      h('p', { class: 'muted' }, '一度間違えた問題が自動でここに溜まります。2回連続で正解すると外れます。')
    ));
    return;
  }

  root.append(
    h('p', { class: 'muted' }, `${items.length} 問の復習待ちがあります。`),
    h('div', { class: 'actions' },
      h('a', { class: 'btn', href: '#/quiz?weak=1' }, '一問一答だけ復習'),
      h('button', { class: 'ghost', onclick: () => {
        if (confirm('復習リストを全てクリアしますか？')) {
          items.forEach(q => setReview(q.id, false));
          location.reload();
        }
      } }, '全クリア'),
    ),
    h('hr'),
    ...items.map(q => h('div', { class: 'card' },
      h('div', { class: 'q-meta' },
        h('span', { class: 'tag' }, typeLabel(q._type)),
        h('span', { class: 'tag' }, q.category || ''),
        h('span', { class: 'pill bad' }, `誤答 ${hist[q.id]?.w || 0}回`),
        h('span', { class: 'pill good' }, `正答 ${hist[q.id]?.c || 0}回`),
      ),
      h('div', { class: 'q-text' }, q.question || q.template || ''),
      answerBlock(q),
      h('div', { class: 'actions' },
        h('button', { class: 'ghost', onclick: () => { setReview(q.id, false); location.reload(); } }, '✓ 覚えた（リスト除外）')
      )
    ))
  );
}

function typeLabel(t) {
  return { quiz: '一問一答', journal: '仕訳', fill: '穴埋め', calc: '計算' }[t] || t;
}

function answerBlock(q) {
  if (q._type === 'quiz') {
    return h('div', { class: 'explanation' },
      h('div', {}, `正解: ${q.choices[q.answer]}`),
      q.explanation ? h('div', { style: { marginTop: '4px' } }, q.explanation) : ''
    );
  }
  if (q._type === 'journal') {
    return h('div', { class: 'explanation' },
      h('div', {}, '正解仕訳:'),
      h('ul', {}, ...q.answer.map(a => h('li', {}, `(借) ${a.drAcc} ${a.drAmt.toLocaleString()} / (貸) ${a.crAcc} ${a.crAmt.toLocaleString()}`))),
      q.explanation ? h('div', {}, q.explanation) : ''
    );
  }
  if (q._type === 'fill') {
    return h('div', { class: 'explanation' },
      h('div', {}, `正解: ${q.answers.join(' / ')}`),
      q.explanation ? h('div', {}, q.explanation) : ''
    );
  }
  if (q._type === 'calc') {
    return h('div', { class: 'explanation' },
      h('ul', {}, ...q.fields.map(f => h('li', {}, `${f.label}: ${f.answer.toLocaleString()}`))),
      q.explanation ? h('div', {}, q.explanation) : ''
    );
  }
  return '';
}
