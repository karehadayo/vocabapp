// 習熟度(C 未定着 / B 定着中 / A 定着)と、学習範囲の自動調整
// C: まだ出てきていない新出の語 / B: 新出ではないが定着していない語 / A: 定着している語
import { load, save, srsMap, igns, setScope, DEF_SCOPE } from './store.js';
import { levelOf } from './srs.js';

export const LV = [
  { id: 0, key: 'C', name: '未定着', label: 'C 未定着', color: 'var(--mut)', desc: 'まだ出てきていない新出の語' },
  { id: 1, key: 'B', name: '定着中', label: 'B 定着中', color: 'var(--warn)', desc: '新出ではないが、まだ定着していない語' },
  { id: 2, key: 'A', name: '定着', label: 'A 定着', color: 'var(--ok)', desc: '定着している語' },
];
export const RANGE_TARGET = 60;   // 自動で絞る学習範囲の目安(未定着+定着中の語数)

// ---- 保存 ----
const gm = d => load(d.id + ':g', {});
export const plcOf = d => load(d.id + ':plc', null);
export const savePlc = (d, v) => save(d.id + ':plc', v);
export const ckOf = d => load(d.id + ':ck', { last: Date.now(), hist: [] });
export const saveCk = (d, v) => save(d.id + ':ck', v);

export function gradeId(d, wid) {
  if (igns(d.id).has(wid)) return 2;
  const r = gm(d)[wid]; return r ? r.g : 0;
}
export const gradeRec = (d, wid) => gm(d)[wid] || null;
export function edit(d, f) { const G = gm(d); f(G); save(d.id + ':g', G); }
export function resetWord(d, wid) { edit(d, G => { delete G[wid]; }); }

// 学習した語は C → B に進める(A はそのまま。A→B・B→A は定着テストで決まる)
export function touch(d, wid) {
  if (wid == null) return;
  const G = gm(d), r = G[wid]; if (r && r.g > 0) return;
  G[wid] = { g: 1, t: Date.now(), ck: 0 }; save(d.id + ':g', G);
}

// 旧バージョンの学習記録から評価を引き継ぐ(記録はあるが評価がない語だけ)
export function initGrades(d) {
  const G = gm(d), P = srsMap(d.id), now = Date.now(); let n = 0;
  for (const w of d.words) {
    const id = d.wid(w); if (G[id]) continue;
    let any = false, min = 3, ls = 0;
    for (const it of w._items) { const r = P[it.key]; if (r) { any = true; min = Math.min(min, levelOf(r)); ls = Math.max(ls, r.ls || 0); } else min = 0; }
    if (!any) continue;
    G[id] = { g: min === 3 ? 2 : 1, t: ls || now, ck: ls || now }; n++;
  }
  if (n) save(d.id + ':g', G);
  if (load(d.id + ':ck', null) === null) save(d.id + ':ck', { last: now, hist: [] });
}

// ---- 学習の単位(英単語=セクション / それ以外=番号の区切り) ----
const BAND = 25, uc = new Map();
export function units(d) {
  const hit = uc.get(d.id); if (hit && hit.n === d.words.length) return hit.us;
  let us;
  if (d.id === 'eng') us = d.sections.map(s => ({ id: s.id, title: s.title, words: d.words.filter(w => d.sectionOf(w) === s.id) }));
  else {
    const ws = [...d.words].sort((a, b) => (d.numberOf(a) || 1e9) - (d.numberOf(b) || 1e9)); us = [];
    for (let i = 0; i < ws.length; i += BAND) { const c = ws.slice(i, i + BAND); us.push({ id: 'b' + (i / BAND + 1), title: `No.${d.numberOf(c[0])}〜${d.numberOf(c[c.length - 1])}`, words: c }); }
  }
  us = us.filter(u => u.words.length);
  us.forEach(u => { const ns = u.words.map(w => d.numberOf(w)).filter(Boolean); u.from = ns.length ? Math.min(...ns) : 0; u.to = ns.length ? Math.max(...ns) : 0; });
  uc.set(d.id, { n: d.words.length, us }); return us;
}
export function unitOfWord(d) { const m = new Map(); units(d).forEach((u, i) => u.words.forEach(w => m.set(d.wid(w), i))); return m; }

// ---- 学習範囲の自動調整 ----
// 評価が A でない語(C・B)がある最初の単位から順に、目安の語数になるまでを範囲にする
export function applyUnits(d, ids) {
  const sc = { ...DEF_SCOPE, secs: [] };
  if (ids.length) {
    if (d.id === 'eng') sc.secs = ids;
    else { const us = units(d).filter(u => ids.includes(u.id)); sc.rf = String(Math.min(...us.map(u => u.from))); sc.rt = String(Math.max(...us.map(u => u.to))); }
  }
  setScope(d.id, sc);
}
export function autoRange(d, target = RANGE_TARGET) {
  const ign = igns(d.id), G = gm(d);
  const cnt = units(d).map(u => {
    let c = 0, b = 0;
    for (const w of u.words) { const id = d.wid(w); if (ign.has(id)) continue; const g = G[id] ? G[id].g : 0; if (g === 0) c++; else if (g === 1) b++; }
    return { u, c, b };
  });
  const ids = []; let budget = 0;
  for (const x of cnt) {
    if (!x.c && !x.b) continue;   // すべて A の単位は飛ばす
    ids.push(x.u.id); budget += x.c + x.b;
    if (budget >= target) break;
  }
  applyUnits(d, ids); return ids;
}
