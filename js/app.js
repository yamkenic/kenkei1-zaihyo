import { register, start, navigate } from './router.js';
import { calcStreak } from './storage.js';
import * as home from './views/home.js';
import * as quiz from './views/quiz.js';
import * as journal from './views/journal.js';
import * as fill from './views/fill.js';
import * as calc from './views/calc.js';
import * as exam from './views/exam.js';
import * as past from './views/past.js';
import * as drill from './views/drill.js';
import * as worksheet from './views/worksheet.js';
import * as roadmap from './views/roadmap.js';
import * as unit from './views/unit.js';
import * as theory from './views/theory.js';
import * as review from './views/review.js';
import * as stats from './views/stats.js';
import * as glossary from './views/glossary.js';
import * as settings from './views/settings.js';
import * as guide from './views/guide.js';

register('home', home.render);
register('quiz', quiz.render);
register('journal', journal.render);
register('fill', fill.render);
register('calc', calc.render);
register('exam', exam.render);
register('past', past.render);
register('drill', drill.render);
register('worksheet', worksheet.render);
register('roadmap', roadmap.render);
register('unit', unit.render);
register('theory', theory.render);
register('review', review.render);
register('stats', stats.render);
register('glossary', glossary.render);
register('settings', settings.render);
register('guide', guide.render);

// ナビ開閉
document.getElementById('nav-toggle')?.addEventListener('click', () => {
  document.getElementById('side-nav').classList.toggle('open');
});

// ストリーク表示更新
function updateStreak() {
  const el = document.getElementById('today-streak');
  if (el) el.textContent = `🔥 ${calcStreak()}日`;
}
updateStreak();
window.addEventListener('hashchange', updateStreak);

// PWA登録
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

start();
