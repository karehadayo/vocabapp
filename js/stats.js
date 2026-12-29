// 学習記録: 日別の活動ログ・連続日数・XP・実績
import { load, save } from './store.js';
import { dayKey, dayStart, DAY, keyToDate } from './util.js';

const blank = () => ({ q: 0, c: 0, ms: 0, xp: 0, nw: 0, d: {} });
const acts = () => load('act', {});
function ent(a, k = dayKey()) { return a[k] || (a[k] = blank()); }

export function logAnswer({ deck, mode, ok, ms = 0, xp = 0 }) {
  const a = acts(), e = ent(a);
  e.q++; if (ok) e.c++; e.ms += Math.min(ms, 60000); e.xp += xp;
  const d = e.d[deck] || (e.d[deck] = [0, 0, 0]); d[0]++; if (ok) d[1]++;
  save('act', a);
  const m = load('mst', {}); const x = ((m[deck] ||= {})[mode] ||= [0, 0]); x[0]++; if (ok) x[1]++; save('mst', m);
}
export function addXp(n) { const a = acts(), e = ent(a); e.xp += n; save('act', a); }
export function logNew(deck, n = 1) { const a = acts(), e = ent(a); e.nw += n; const d = e.d[deck] || (e.d[deck] = [0, 0, 0]); d[2] += n; save('act', a); }
export const today = () => acts()[dayKey()] || blank();
export const newToday = deck => (today().d[deck] || [0, 0, 0])[2];
export function history(n) {
  const a = acts(), out = []; let t = dayStart();
  for (let i = n - 1; i >= 0; i--) { const k = dayKey(t - i * DAY); out.push({ k, t: t - i * DAY, ...(a[k] || blank()) }); }
  return out;
}
export function totals() {
  const a = acts(); let q = 0, c = 0, ms = 0, xp = 0, days = 0;
  for (const k in a) { q += a[k].q; c += a[k].c; ms += a[k].ms; xp += a[k].xp; if (a[k].q > 0) days++; }
  return { q, c, ms, xp, days };
}
export function streak() {
  const a = acts(); let cur = 0, d = dayStart();
  const doneToday = (a[dayKey(d)]?.q || 0) > 0;
  if (!doneToday) d -= DAY;
  while ((a[dayKey(d)]?.q || 0) > 0) { cur++; d -= DAY; }
  const ks = Object.keys(a).filter(k => a[k].q > 0).sort();
  let best = 0, run = 0, prev = null;
  for (const k of ks) { const t = keyToDate(k).getTime(); run = prev !== null && Math.round((t - prev) / DAY) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = t; }
  return { cur, best: Math.max(best, cur), doneToday };
}
// XP とレベル(レベルnに必要な累計XP = 50n(n-1))
export const needXp = n => 50 * n * (n - 1);
export function levelInfo(xp) {
  let n = 1; while (needXp(n + 1) <= xp) n++;
  const lo = needXp(n), hi = needXp(n + 1);
  return { n, xp, lo, hi, pct: Math.round((xp - lo) / (hi - lo) * 100) };
}

// ---- 実績 ----
export const meta = () => load('meta', { ach: {}, cnt: {} });
export const bump = (k, v = 1, max = false) => { const m = meta(); m.cnt = m.cnt || {}; m.cnt[k] = max ? Math.max(m.cnt[k] || 0, v) : (m.cnt[k] || 0) + v; save('meta', m); };
export const ACH = [
  { id: 'first', ic: '🌱', name: 'はじめの一歩', desc: '初めて問題に答えた', t: s => s.q >= 1 },
  { id: 'q100', ic: '💯', name: '100問突破', desc: '合計100問に解答', t: s => s.q >= 100 },
  { id: 'q500', ic: '📚', name: '500問突破', desc: '合計500問に解答', t: s => s.q >= 500 },
  { id: 'q1000', ic: '🚀', name: '1000問突破', desc: '合計1000問に解答', t: s => s.q >= 1000 },
  { id: 'q5000', ic: '🏔️', name: '5000問突破', desc: '合計5000問に解答', t: s => s.q >= 5000 },
  { id: 's3', ic: '🔥', name: '3日連続', desc: '3日続けて学習', t: s => s.best >= 3 },
  { id: 's7', ic: '🔥', name: '1週間連続', desc: '7日続けて学習', t: s => s.best >= 7 },
  { id: 's14', ic: '🌋', name: '2週間連続', desc: '14日続けて学習', t: s => s.best >= 14 },
  { id: 's30', ic: '☄️', name: '30日連続', desc: '30日続けて学習', t: s => s.best >= 30 },
  { id: 's100', ic: '👑', name: '100日連続', desc: '100日続けて学習', t: s => s.best >= 100 },
  { id: 'm10', ic: '⭐', name: '10語定着', desc: '10語を A(定着)に', t: s => s.mastered >= 10 },
  { id: 'm50', ic: '🌟', name: '50語定着', desc: '50語を A(定着)に', t: s => s.mastered >= 50 },
  { id: 'm100', ic: '💫', name: '100語定着', desc: '100語を A(定着)に', t: s => s.mastered >= 100 },
  { id: 'm300', ic: '🏅', name: '300語定着', desc: '300語を A(定着)に', t: s => s.mastered >= 300 },
  { id: 'perfect', ic: '🎯', name: 'パーフェクト', desc: '10問以上のセッションを全問正解', t: s => s.cnt.perfect >= 1 },
  { id: 'perfect5', ic: '🏆', name: 'パーフェクト5回', desc: '全問正解のセッションを5回', t: s => s.cnt.perfect >= 5 },
  { id: 'exam90', ic: '🎓', name: '模擬テスト90点', desc: '模擬テストで90%以上', t: s => s.cnt.exam >= 90 },
  { id: 'ta30', ic: '⚡', name: 'タイムアタック30', desc: 'タイムアタックで30問正解', t: s => s.cnt.ta >= 30 },
  { id: 'lv5', ic: '🎖️', name: 'レベル5', desc: 'レベル5に到達', t: s => s.level >= 5 },
  { id: 'lv10', ic: '🥇', name: 'レベル10', desc: 'レベル10に到達', t: s => s.level >= 10 },
  { id: 'd30', ic: '🗓️', name: '学習30日', desc: '合計30日学習', t: s => s.days >= 30 },
];
export function achState(mastered) { const tt = totals(), st = streak(), m = meta(); return { q: tt.q, days: tt.days, best: st.best, mastered, level: levelInfo(tt.xp).n, cnt: m.cnt || {} }; }
export function checkAch(mastered) {
  const m = meta(), s = achState(mastered), got = [];
  for (const a of ACH) if (!m.ach[a.id] && a.t(s)) { m.ach[a.id] = Date.now(); got.push(a); }
  if (got.length) save('meta', m);
  return got;
}
