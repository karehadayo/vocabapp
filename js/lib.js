// 学習ロジック: 出題範囲・進捗集計・出題キューの作成(デッキに依存しない部分)
import { cfg, favs, sels, igns, srsMap, scopeOf, notes } from './store.js';
import { isWeak } from './srs.js';
import { gradeId } from './grade.js';
import * as stats from './stats.js';
import { shuffle, dayStart, DAY } from './util.js';

export const P = d => srsMap(d.id);
export const isIgn = (d, it) => igns(d.id).has(it.wid);

export function inScope(d, it, sc = scopeOf(d.id), F = favs(d.id), Sel = sels(d.id), Pm = P(d)) {
  const w = it.w;
  if (sc.useSel && Sel.size && !Sel.has(it.wid)) return false;
  if (sc.secs.length && !sc.secs.includes(d.sectionOf(w))) return false;
  const rf = sc.rf === '' ? null : +sc.rf, rt = sc.rt === '' ? null : +sc.rt;
  if (rf !== null || rt !== null) { const n = d.numberOf(w); if (!n || (rf !== null && n < rf) || (rt !== null && n > rt)) return false; }
  if (sc.fav && !F.has(it.wid)) return false;
  if (sc.weak && !isWeak(Pm[it.key])) return false;
  return true;
}
export function scopeItems(d) {
  const sc = scopeOf(d.id), F = favs(d.id), Sel = sels(d.id), Pm = P(d);
  return d.items.filter(it => inScope(d, it, sc, F, Sel, Pm));
}
export function scopeLabel(d) {
  const sc = scopeOf(d.id), a = [];
  if (sc.useSel && sels(d.id).size) a.push('選択した' + sels(d.id).size + '語');
  if (sc.secs.length) a.push(sc.secs.length === 1 ? d.sectionTitle(sc.secs[0]) : sc.secs.length + 'セクション');
  if (sc.rf !== '' || sc.rt !== '') a.push(`No.${sc.rf || 1}〜${sc.rt || ''}`);
  if (sc.fav) a.push('★のみ'); if (sc.weak) a.push('苦手のみ');
  return a.length ? a.join(' / ') : 'すべて';
}
export const scopeWordCount = d => new Set(scopeItems(d).map(it => it.wid)).size;
export const scopeIsAll = d => scopeLabel(d) === 'すべて';

// 単語の評価: 0=C 未定着 / 1=B 定着中 / 2=A 定着
export const wordLevel = (d, w) => gradeId(d, d.wid(w));
export function summary(d) {
  const Pm = P(d), ign = igns(d.id), now = Date.now(), t0 = dayStart(now);
  const o = { words: d.words.length, lv: [0, 0, 0], due: 0, weak: 0, seen: 0, forecast: Array(7).fill(0), ign: 0 };
  for (const w of d.words) { o.lv[wordLevel(d, w, Pm, ign)]++; if (ign.has(d.wid(w))) o.ign++; }
  for (const it of d.items) {
    if (ign.has(it.wid)) continue;
    const r = Pm[it.key]; if (!r) continue; o.seen++;
    if (isWeak(r)) o.weak++;
    if (gradeId(d, it.wid) === 2) continue;   // A(定着)は定着テストで確認するので、毎日の復習には出さない
    if (r.due <= now) o.due++; else { const k = Math.floor((dayStart(r.due) - t0) / DAY); if (k >= 0 && k < 7) o.forecast[k]++; }
  }
  o.forecast[0] += o.due;
  return o;
}
export const masteredTotal = decks => decks.reduce((a, d) => a + (d.words ? summary(d).lv[2] : 0), 0);

// 今日の学習の内訳
export function plan(d) {
  const items = scopeItems(d).filter(it => !isIgn(d, it)), Pm = P(d), now = Date.now();
  const notA = it => gradeId(d, it.wid) !== 2;   // A(定着)の語は新出にも毎日の復習にも出さない
  const due = items.filter(it => Pm[it.key] && Pm[it.key].due <= now && notA(it));
  const fresh = items.filter(it => !Pm[it.key] && notA(it));
  const known = new Set(d.items.filter(it => Pm[it.key]).map(it => it.wid));
  const newLeft = Math.max(0, cfg.newPerDay - stats.newToday(d.id));
  const freshWords = new Set(fresh.filter(it => !known.has(it.wid)).map(it => it.wid));
  const ahead = items.filter(it => Pm[it.key] && Pm[it.key].due > now && notA(it)).sort((a, b) => Pm[a.key].due - Pm[b.key].due);
  return { due, fresh, known, newLeft, newAvail: Math.min(newLeft, freshWords.size), freshWords: freshWords.size, ahead, items };
}
const numOf = (d, it) => d.numberOf(it.w) || 1e9;
function orderFresh(d, fr) { return cfg.order === 'random' ? shuffle(fr) : [...fr].sort((a, b) => numOf(d, a) - numOf(d, b) || a.i - b.i); }
function takeNew(d, fr, known, budget) {
  const ws = new Set(), out = [];
  for (const it of orderFresh(d, fr)) {
    if (known.has(it.wid) || ws.has(it.wid)) { out.push(it); continue; }
    if (ws.size < budget) { ws.add(it.wid); out.push(it); }
  }
  return out;
}
// 賢いセッション: 期限の来た復習 + 新規語。mode は出題時に習熟度から決める
export function buildSmart(d, { ahead = false, len = cfg.len } = {}) {
  const pl = plan(d), Pm = P(d);
  const due = [...pl.due].sort((a, b) => Pm[a.key].due - Pm[b.key].due);
  const budget = ahead ? Math.max(pl.newLeft, cfg.newPerDay) : pl.newLeft;
  const fresh = takeNew(d, pl.fresh, pl.known, budget);
  let nNew = Math.min(fresh.length, due.length ? Math.max(1, Math.round(len * .4)) : len);
  let nRev = Math.min(due.length, len - nNew);
  nNew = Math.min(fresh.length, len - nRev);
  const revs = due.slice(0, nRev), news = fresh.slice(0, nNew);
  let extra = [];
  if (ahead && revs.length + news.length < len) extra = pl.ahead.slice(0, len - revs.length - news.length);
  const out = [], rs = [...revs, ...extra];
  let ri = 0, ni = 0; const step = news.length ? Math.max(1, Math.round(rs.length / news.length)) : 99;
  while (ri < rs.length || ni < news.length) {
    for (let k = 0; k < step && ri < rs.length; k++) out.push({ item: rs[ri++], kind: 'review', srs: true });
    if (ni < news.length) out.push({ item: news[ni++], kind: 'new', srs: true });
  }
  return out;
}
export const weakItems = d => { const Pm = P(d); return d.items.filter(it => isWeak(Pm[it.key])).sort((a, b) => (Pm[b.key].wrong || 0) - (Pm[a.key].wrong || 0) || (Pm[b.key].lw || 0) - (Pm[a.key].lw || 0)); };
export const favItems = d => { const F = favs(d.id); return d.items.filter(it => F.has(it.wid)); };

// 練習用の選び方: 期限切れ → 未学習 → 最近見ていないもの
export function pickPractice(d, items, n) {
  const Pm = P(d), now = Date.now(), ign = igns(d.id);
  const pool = items.filter(it => !ign.has(it.wid));
  const base = pool.length >= Math.min(n, 4) ? pool : items;
  const due = shuffle(base.filter(it => Pm[it.key] && Pm[it.key].due <= now));
  const fresh = shuffle(base.filter(it => !Pm[it.key]));
  const rest = shuffle(base.filter(it => Pm[it.key] && Pm[it.key].due > now)).sort((a, b) => (Pm[a.key].ls || 0) - (Pm[b.key].ls || 0));
  return [...due, ...fresh, ...rest].slice(0, n);
}
export function entriesFor(d, modeId, n, items) {
  const m = d.mode(modeId); if (!m) return [];
  if (m.build) return m.build(items, n);
  const ok = items.filter(it => !m.need || m.need(it));
  return pickPractice(d, ok, n).map(it => ({ item: it, mode: modeId, srs: !!m.srs }));
}
export const availFor = (d, modeId, items) => { const m = d.mode(modeId); if (!m) return 0; if (m.avail) return m.avail(items); return items.filter(it => !m.need || m.need(it)).length; };
export const wordNote = (d, wid) => notes(d.id)[wid] || '';
