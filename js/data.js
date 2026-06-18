// JSONデータのロードとキャッシュ
const cache = {};

async function load(name) {
  if (cache[name]) return cache[name];
  const res = await fetch(`./data/${name}.json`);
  if (!res.ok) throw new Error(`${name}.json の読み込みに失敗`);
  const data = await res.json();
  cache[name] = data;
  return data;
}

export const loadQuiz     = () => load('quiz');
export const loadJournal  = () => load('journal');
export const loadFill     = () => load('fill');
export const loadCalc     = () => load('calc');
export const loadExam     = () => load('exam');
export const loadGlossary = () => load('glossary');
export const loadPastIndex = () => load('past-index');
export const loadWorksheetIndex = () => load('worksheet-index');
export const loadRoadmap = () => load('roadmap');
export const loadTheory = () => load('theory');

export async function loadPastSet(file) {
  const key = 'past:' + file;
  if (cache[key]) return cache[key];
  const res = await fetch('./data/' + file);
  if (!res.ok) throw new Error(`${file} の読み込みに失敗`);
  const data = await res.json();
  cache[key] = data;
  return data;
}

export async function loadWorksheet(file) {
  const key = 'ws:' + file;
  if (cache[key]) return cache[key];
  const res = await fetch('./data/' + file);
  if (!res.ok) throw new Error(`${file} の読み込みに失敗`);
  const data = await res.json();
  cache[key] = data;
  return data;
}

// 全問題を横断的に取得（復習リスト用）
export async function loadAllQuestions() {
  const [q, j, f, c] = await Promise.all([loadQuiz(), loadJournal(), loadFill(), loadCalc()]);
  return [
    ...q.map(x => ({ ...x, _type: 'quiz' })),
    ...j.map(x => ({ ...x, _type: 'journal' })),
    ...f.map(x => ({ ...x, _type: 'fill' })),
    ...c.map(x => ({ ...x, _type: 'calc' })),
  ];
}
