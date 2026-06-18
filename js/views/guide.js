// 学習の進め方ガイド：本試験までの推奨ステップを表示する
import { h } from '../util.js';

export function render(root) {
  const targetDate = new Date('2026-09-13');
  const days = Math.max(0, Math.ceil((targetDate - new Date()) / 86400000));

  root.append(
    h('h2', {}, '📘 学習の進め方ガイド'),
    h('div', { class: 'card' },
      h('div', { class: 'muted' }, '本試験まで（目安）'),
      h('div', { style: { fontSize: '24px', fontWeight: 700 } }, `あと ${days} 日`),
      h('p', { style: { marginTop: '12px' } },
        '建設業経理士1級 財務諸表は、第1問（論述　20点）／第2問（穴埋め　14点）／第3問（正誤　16点）／第4問（個別論点　14点）／第5問（精算表　36点）の100点満点。',
        h('strong', {}, '70点以上で合格'),
        '。第5問が最大配点なので、まず「精算表で安定して高得点を取れる状態」を作るのが定石です。'
      ),
    ),

    h('h3', {}, '🎯 5フェーズの学習ステップ'),

    step('1', '🌱', '基礎固めフェーズ',
      '会計の概念・原則・建設業会計の特徴を押さえる。',
      [
        ['📚 学習ロードマップ', '#/roadmap', 'Phase 1〜2 のユニットを順に消化'],
        ['📖 用語集', '#/glossary', '迷ったらここで確認'],
        ['📝 一問一答', '#/quiz', 'スキマ時間にコツコツ'],
      ],
      '目安：合格まで残り日数の前半 1/3。'
    ),

    step('2', '🧮', '計算系フェーズ（第4問・第5問の土台作り）',
      '建設業会計の計算パターン（工事進行基準・減価償却・引当金・税効果）に手を慣らす。「第5問で安定して高得点」をここで作る。',
      [
        ['📒 仕訳ドリル', '#/journal', '基本仕訳を反復'],
        ['🎲 ランダム計算ドリル', '#/drill', '毎回数値が変わる練習'],
        ['🧾 第5問 精算表', '#/worksheet', '14ステップで段階的に']
      ],
      'まずは ws-001（基本3整理）→ 本試験のもの（ws-r30〜38）の順で。'
    ),

    step('3', '🗣', '論述対策（第1問）',
      '頻出論点を「定義→趣旨→例」の3部構成で書けるように。',
      [
        ['🗣 第1問 論述対策', '#/theory', '15論点を回す（偶発債務・退職給付・工事進行基準など）'],
      ],
      '模範解答を写経 → 穴埋め演習 → 自力で書く、の3段階。'
    ),

    step('4', '🗂', '過去問演習フェーズ',
      '第28〜38回までを通して論点パターンを把握。第2・3問は出題範囲が広いため、回数をこなすのが重要。',
      [
        ['🗂 過去問', '#/past', '第30〜38回（自動採点）'],
        ['🧾 第5問 精算表', '#/worksheet', 'ws-r30〜r38を解き直し']
      ],
      '同じ回を2周、間違えた問題は復習リストへ。'
    ),

    step('5', '⏱', '直前期：模試＋総仕上げ',
      '時間配分（90分）の感覚を体に入れる。間違えた論点だけ集中復習。',
      [
        ['⏱ 模試（オリジナル）', '#/exam', '本試験形式・タイマー付'],
        ['🔁 復習リスト', '#/review', '間違えた問題のみ'],
        ['📊 学習統計', '#/stats', '弱点を可視化']
      ],
      '直前2週間。新しい論点には手を出さず、復習に集中。'
    ),

    h('h3', { style: { marginTop: '24px' } }, '🕒 1日のおすすめサイクル'),
    h('div', { class: 'card' },
      h('ul', {},
        h('li', {}, h('strong', {}, '朝・通勤など短時間（5〜10分）：'), '一問一答／用語集'),
        h('li', {}, h('strong', {}, 'まとまった時間（30〜60分）：'), '仕訳ドリル or 精算表 1本'),
        h('li', {}, h('strong', {}, '寝る前（10分）：'), '復習リスト＋論述の音読'),
      ),
      h('p', { class: 'muted' }, '🔥 連続学習日数（streak）はホームで確認できます。')
    ),

    h('h3', { style: { marginTop: '24px' } }, '💡 配点と優先順位'),
    h('div', { class: 'card' },
      h('table', { style: { width: '100%' } },
        h('thead', {},
          h('tr', {},
            h('th', { style: { textAlign: 'left' } }, '問'),
            h('th', { style: { textAlign: 'right' } }, '配点'),
            h('th', { style: { textAlign: 'left' } }, '優先度'),
            h('th', { style: { textAlign: 'left' } }, 'ねらい'),
          )
        ),
        h('tbody', {},
          row('第5問 精算表', '36点', '★★★', '最重要。安定して30点台を狙う'),
          row('第1問 論述', '20点', '★★', '頻出論点で部分点を確実に'),
          row('第3問 正誤', '16点', '★★', 'パターン化された論点が多い'),
          row('第2問 穴埋め', '14点', '★', '用語集と一問一答で対応'),
          row('第4問 個別', '14点', '★', '出題テーマが回によって変わる'),
        )
      ),
      h('p', { class: 'muted', style: { marginTop: '8px' } },
        '合格ラインは70点。第5問で安定して高得点を取るのが最短距離で、「第5問30 + 第1問15 + 第3問10 + 第2問10 + 第4問5 = 70点」のような配分が現実的な目標です（第5問は満点36点のうち30点を狙う）。'
      )
    ),

    h('div', { style: { marginTop: '24px', textAlign: 'center' } },
      h('a', { class: 'button', href: '#/' }, '← ホームに戻る')
    ),
  );
}

function step(no, emoji, title, lead, links, hint) {
  return h('div', { class: 'card', style: { borderLeft: '4px solid var(--accent, #4a90e2)' } },
    h('div', { style: { fontSize: '18px', fontWeight: 700 } }, `Step ${no}　${emoji} ${title}`),
    h('p', { style: { marginTop: '6px' } }, lead),
    h('div', { class: 'actions', style: { marginTop: '8px', flexWrap: 'wrap' } },
      ...links.map(([label, href, sub]) =>
        h('a', { class: 'button ghost', href, title: sub }, label)
      )
    ),
    h('p', { class: 'muted', style: { marginTop: '8px', fontSize: '12px' } }, hint),
  );
}

function row(name, point, prio, aim) {
  return h('tr', {},
    h('td', {}, name),
    h('td', { style: { textAlign: 'right' } }, point),
    h('td', {}, prio),
    h('td', {}, aim),
  );
}
