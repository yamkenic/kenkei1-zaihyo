// localStorageラッパー＋学習履歴管理
const PREFIX = 'kenkei1zh:';

function get(key, fallback = null) {
  try {
    const v = localStorage.getItem(PREFIX + key);
    return v == null ? fallback : JSON.parse(v);
  } catch { return fallback; }
}

function set(key, val) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(val)); } catch {}
}

function remove(key) {
  try { localStorage.removeItem(PREFIX + key); } catch {}
}

// 学習履歴 history[questionId] = { c: 正答数, w: 誤答数, last: 日付, review: bool }
export function getHistory() { return get('history', {}); }
export function saveHistory(h) { set('history', h); }

export function recordAnswer(qid, isCorrect, category) {
  const h = getHistory();
  const rec = h[qid] || { c: 0, w: 0, last: null, cat: category, review: false };
  if (isCorrect) {
    rec.c += 1;
    // 2連続正解で復習リストから外す
    if (rec.review && rec.c - rec.w >= 2) rec.review = false;
  } else {
    rec.w += 1;
    rec.review = true;
  }
  rec.last = new Date().toISOString();
  rec.cat = category || rec.cat;
  h[qid] = rec;
  saveHistory(h);

  // 日次統計
  addDailyStat(isCorrect);
}

export function setReview(qid, flag) {
  const h = getHistory();
  if (!h[qid]) h[qid] = { c: 0, w: 0, last: null, review: !!flag };
  else h[qid].review = !!flag;
  saveHistory(h);
}

// 日次統計 daily[YYYY-MM-DD] = { c, w }
export function getDaily() { return get('daily', {}); }
function addDailyStat(isCorrect) {
  const d = getDaily();
  const k = new Date().toISOString().slice(0, 10);
  const r = d[k] || { c: 0, w: 0 };
  if (isCorrect) r.c++; else r.w++;
  d[k] = r;
  set('daily', d);
}

// 連続学習日数
export function calcStreak() {
  const d = getDaily();
  const keys = Object.keys(d).sort().reverse();
  if (keys.length === 0) return 0;
  let streak = 0;
  let cursor = new Date();
  // 今日まだなら、直近の学習日が「昨日」までなら継続
  const todayK = cursor.toISOString().slice(0, 10);
  if (keys[0] !== todayK) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (true) {
    const k = cursor.toISOString().slice(0, 10);
    if (d[k]) { streak++; cursor.setDate(cursor.getDate() - 1); }
    else break;
  }
  return streak;
}

// 過去問演習スコア履歴
export function pushExamScore(rec) {
  const arr = get('examScores', []);
  arr.push({ ...rec, at: new Date().toISOString() });
  set('examScores', arr);
}
export function getExamScores() { return get('examScores', []); }

// 振り返りタグ（ミスの原因記録）
// 構造: reflections[qid] = [{ tags: ['knowledge','misread',...], at: ISO }]
export const REFLECTION_TAGS = [
  { id: 'knowledge', label: '知識不足', desc: '用語・基準そのものを知らなかった' },
  { id: 'misread',   label: '読み間違い', desc: '問題文の条件を取り違えた' },
  { id: 'judge',     label: '判断ミス', desc: '基準は知っていたが当てはめを誤った' },
  { id: 'calc',      label: '計算ミス', desc: '計算過程で誤った' },
  { id: 'careless',  label: 'ケアレスミス', desc: '見直せば気づけたはず' },
];
export function recordReflection(qid, tags) {
  const all = get('reflections', {});
  if (!all[qid]) all[qid] = [];
  all[qid].push({ tags, at: new Date().toISOString() });
  set('reflections', all);
}
export function getReflections() { return get('reflections', {}); }

// 設定
const DEFAULTS = {
  shuffleChoices: true,
  showExplanationImmediately: true,
  examTimeMin: 90,
};
export function getSettings() { return { ...DEFAULTS, ...get('settings', {}) }; }
export function saveSettings(s) { set('settings', { ...getSettings(), ...s }); }

// ========== 間隔反復（SRS）スケジューラ ==========
// srs[key] = { stage: 0..n, due: 'YYYY-MM-DD', last: ISO }
// 正解：stageを+1、次回出題日 = today + INTERVALS[stage]日
// 不正解：stageを0にリセット、翌日に再出題
const SRS_INTERVALS = [1, 3, 7, 14, 30, 60]; // 日

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function addDays(yyyyMmDd, n) {
  const d = new Date(yyyyMmDd);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

export function getSrs() { return get('srs', {}); }
export function recordSrsResult(key, ok) {
  const all = getSrs();
  const cur = all[key] || { stage: 0, due: todayKey(), last: null };
  if (ok) {
    cur.stage = Math.min(cur.stage + 1, SRS_INTERVALS.length - 1);
  } else {
    cur.stage = 0;
  }
  cur.due = addDays(todayKey(), SRS_INTERVALS[cur.stage]);
  cur.last = new Date().toISOString();
  all[key] = cur;
  set('srs', all);
  return cur;
}
// 指定prefix（例: "past:r34:"）に属するキーのうち、今日までに復習期限がきているものを返す
export function getDueKeys(prefix) {
  const all = getSrs();
  const today = todayKey();
  return Object.keys(all)
    .filter(k => k.startsWith(prefix))
    .filter(k => !all[k].due || all[k].due <= today);
}
// 指定prefix配下のSRS統計（学習済・本日復習対象・新規）
export function getSrsStats(prefix, totalKeys) {
  const all = getSrs();
  const today = todayKey();
  let learned = 0, due = 0;
  for (const k of totalKeys) {
    const rec = all[prefix + k];
    if (!rec) continue;
    learned++;
    if (!rec.due || rec.due <= today) due++;
  }
  return { total: totalKeys.length, learned, due, fresh: totalKeys.length - learned };
}

export function resetAll() {
  ['history', 'daily', 'examScores', 'settings', 'reflections', 'srs', 'unitProgress'].forEach(remove);
}

// ============ ユニット進捗（ロードマップ）============
export function getUnitProgress() { return get('unitProgress', {}); }
export function setUnitStatus(unitId, status) {
  const all = getUnitProgress();
  if (status === 'none') delete all[unitId];
  else all[unitId] = { status, updatedAt: new Date().toISOString() };
  set('unitProgress', all);
}
export function getUnitStatus(unitId) {
  return getUnitProgress()[unitId]?.status || 'none';
}
