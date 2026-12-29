// 習熟度チェック(実力判定)と定着テスト(週1回)
import { cfg, srsMap, saveSrs, igns } from './store.js';
import { schedule } from './srs.js';
import * as lib from './lib.js';
import { LV, units, gradeId, gradeRec, edit, plcOf, savePlc, ckOf, saveCk, autoRange } from './grade.js';
import { shuffle, pick, dayStart, DAY, ROLL, esc, fmtNum } from './util.js';
import { icon, stackBar } from './ui.js';

export const WD = ['日', '月', '火', '水', '木', '金', '土'];
const PASS = .66;          // 実力判定: この正答率以上なら「その範囲は身についている」
const TEST_B_MAX = 40;     // 定着テスト1回あたりの B の語数の上限
const TEST_A_MAX = 15;     // 〃 A の再確認の語数の上限
export const RECHECK_DAYS = 14;   // A になってからこの日数がたった語は再確認の対象
const fmtDate = t => { const x = new Date(t); return `${x.getMonth() + 1}/${x.getDate()}`; };
const itemOf = w => pick(w._items);
const legend = lv => `<div class="legend">${[2, 1, 0].map(i => `<span><i style="background:${LV[i].color}"></i>${LV[i].label} <b>${fmtNum(lv[i])}</b></span>`).join('')}</div>`;
const bar = lv => stackBar([2, 1, 0].map(i => ({ v: lv[i], c: LV[i].color, l: LV[i].label })));
function pushHist(d, rec) { const ck = ckOf(d); const h = [rec, ...(ck.hist || [])].slice(0, 12); saveCk(d, { last: rec.t, hist: h }); }

// ================= 習熟度チェック =================
export function planPlacement(d, per) {
  const ign = igns(d.id), out = [];
  units(d).forEach(u => {
    shuffle(u.words.filter(w => !ign.has(d.wid(w)))).slice(0, per).forEach((w, i) => out.push({ item: itemOf(w), mode: i % 2 === 0 ? 'choiceEJ' : 'choiceJE', srs: false, kind: 'review' }));
  });
  return shuffle(out);
}
export function finishPlacement(d, res, per) {
  const us = units(d), now = Date.now(), ign = igns(d.id), P = srsMap(d.id);
  const stat = us.map(u => { let n = 0, c = 0; u.words.forEach(w => { const r = res.get(d.wid(w)); if (r) { n++; if (r.ok) c++; } }); return { u, n, c }; });
  let start = us.length;
  for (let i = 0; i < us.length; i++) {
    if (!stat[i].n) continue;
    const n = stat[i].n + (stat[i + 1] ? stat[i + 1].n : 0), c = stat[i].c + (stat[i + 1] ? stat[i + 1].c : 0);
    if (c / n < PASS) { start = i; break; }
  }
  edit(d, G => us.forEach((u, k) => u.words.forEach(w => {
    const id = d.wid(w); if (ign.has(id)) return;
    const cur = G[id], g0 = cur ? cur.g : 0, r = res.get(id);
    if (r) {
      if (r.ok) G[id] = g0 < 2 ? { g: 2, t: now, ck: now } : { ...cur, ck: now };
      else {
        G[id] = { g: 1, t: g0 === 1 ? cur.t : now, ck: cur ? cur.ck || 0 : 0 };
        if (r.key && !P[r.key]) P[r.key] = schedule(null, 0, now);   // 今日の復習に出す
      }
    } else if (k < start && g0 === 0) G[id] = { g: 2, t: now, ck: now };   // 手前の範囲は定着済みとみなす(後日の再確認で確かめる)
  })));
  saveSrs(d.id);
  const startUnit = start < us.length ? us[start] : null;
  savePlc(d, { t: now, per, start: startUnit ? startUnit.id : null, startTitle: startUnit ? startUnit.title : '', auto: true, stat: stat.map(x => ({ id: x.u.id, n: x.n, c: x.c })) });
  autoRange(d);
  const sm = lib.summary(d), tot = stat.reduce((a, x) => a + x.n, 0), ok = stat.reduce((a, x) => a + x.c, 0);
  pushHist(d, { t: now, k: 'plc', n: tot, ok, start: startUnit ? startUnit.title : '' });
  const rows = stat.filter(x => x.n).map(x => { const p = Math.round(x.c / x.n * 100); return `<div class="plrow"><span class="grow">${esc(x.u.title)}</span><span class="muted s">${x.c}/${x.n}</span><div class="bar sm"><i style="width:${p}%"></i></div></div>`; }).join('');
  return `<div class="card pad ckres"><h3 class="h3">判定結果</h3>
    <p class="ck-head">${startUnit ? `<b>${esc(startUnit.title)}</b> から学習を始めましょう` : 'ほぼ全範囲が身についています'}</p>
    <div class="muted s">出題範囲を「${esc(lib.scopeLabel(d))}」に自動で絞りました。</div>
    <div class="ck-bar">${bar(sm.lv)}${legend(sm.lv)}</div>
    <div class="muted s">正解 → A / 間違い → B(今日の復習に出ます) / 開始位置より前の未出題語 → A(後日の再確認で確かめます) / それ以降の未出題語 → C</div>
    <details class="ck-det"><summary>${esc(d.id === 'eng' ? 'セクション' : '番号')}ごとの結果</summary>${rows}</details></div>`;
}

// ================= 定着テスト =================
export function schedDay(now = Date.now()) {
  const t0 = dayStart(now), dow = new Date(t0 - ROLL).getDay(), diff = (dow - cfg.ckDay + 7) % 7;
  return dayStart(t0 - diff * DAY + 12 * 36e5);
}
export function testPool(d, now = Date.now()) {
  const ign = igns(d.id), t0 = dayStart(now), b = [], a = [];
  for (const w of d.words) {
    const id = d.wid(w); if (ign.has(id)) continue;
    const r = gradeRec(d, id); if (!r) continue;
    if (r.g === 1 && (r.t || 0) < t0) b.push({ w, at: r.t || 0 });
    else if (r.g === 2 && now - (r.ck || r.t || 0) >= RECHECK_DAYS * DAY) a.push({ w, at: r.ck || r.t || 0 });
  }
  const old = (x, y) => x.at - y.at; b.sort(old); a.sort(old);
  return { b: b.slice(0, TEST_B_MAX).map(x => x.w), a: a.slice(0, TEST_A_MAX).map(x => x.w), bAll: b.length, aAll: a.length };
}
export function testState(d, now = Date.now()) {
  const pool = testPool(d, now), ck = ckOf(d), sched = schedDay(now), n = pool.b.length + pool.a.length;
  const missed = (ck.last || 0) < sched, due = missed && n > 0, next = due ? sched : sched + 7 * DAY;
  return { pool, n, due, next, daysTo: Math.round((dayStart(next) - dayStart(now)) / DAY), last: ck.last || 0 };
}
export function planTest(d) {
  const pool = testPool(d), out = [];
  const mk = (w, from) => { const it = itemOf(w); let m = d.smart(it, 2); if (m === 'listen') m = 'choiceJE'; return { item: it, mode: m, srs: true, kind: 'review', from }; };
  pool.b.forEach(w => out.push(mk(w, 'b'))); pool.a.forEach(w => out.push(mk(w, 'a')));
  return shuffle(out);
}
export function finishTest(d, res) {
  const now = Date.now(); let up = 0, stay = 0, keep = 0, down = 0; const ups = [], downs = [];
  edit(d, G => res.forEach((r, id) => {
    const cur = G[id]; if (!cur) return;
    if (r.from === 'b') { if (r.ok) { G[id] = { g: 2, t: now, ck: now }; up++; ups.push(id); } else stay++; }
    else if (r.ok) { G[id] = { ...cur, ck: now }; keep++; }
    else { G[id] = { g: 1, t: now, ck: cur.ck || 0 }; down++; downs.push(id); }
  }));
  const plc = plcOf(d); if (plc && plc.auto) autoRange(d);
  const sm = lib.summary(d);
  pushHist(d, { t: now, k: 'test', n: res.size, up, down });
  const names = ids => ids.map(id => esc(d.title(d.byId(id)))).join('、');
  return `<div class="card pad ckres"><h3 class="h3">定着テストの結果</h3>
    <div class="grid3"><div class="stat"><b>${up}</b><small>B → A に昇格</small></div><div class="stat"><b>${stay + keep}</b><small>そのまま</small></div><div class="stat"><b>${down}</b><small>A → B に戻る</small></div></div>
    ${up ? `<div class="muted s">昇格: ${names(ups)}</div>` : ''}${down ? `<div class="muted s">定着中に戻った語: ${names(downs)}</div>` : ''}
    <div class="ck-bar">${bar(sm.lv)}${legend(sm.lv)}</div>
    ${plc && plc.auto ? `<div class="muted s">出題範囲を「${esc(lib.scopeLabel(d))}」に更新しました。</div>` : ''}</div>`;
}

// 自動調整が有効で、今の範囲に未定着(C)がなくなったら次の範囲へ進める
export function maybeExtend(d) {
  const plc = plcOf(d); if (!plc || !plc.auto) return false;
  const ign = igns(d.id), isC = it => !ign.has(it.wid) && gradeId(d, it.wid) === 0;
  if (lib.scopeItems(d).some(isC) || !d.items.some(isC)) return false;
  autoRange(d); return true;
}

// ================= 画面用の部品 =================
export function stateLine(d) {
  const ts = testState(d), day = WD[cfg.ckDay];
  if (ts.due) return `今日は定着テストの日です(B ${ts.pool.b.length}語・A再確認 ${ts.pool.a.length}語)`;
  return `次回の定着テスト: ${day}曜日(${ts.daysTo === 0 ? '今日' : 'あと' + ts.daysTo + '日'})`;
}
export function ckCardHTML(d) {
  if (!d.words.length) return '';
  const plc = plcOf(d), ts = testState(d);
  if (!plc) return `<section class="card pad ckcard"><div class="row-h"><b>${icon('target', 18)} 習熟度チェック</b><span class="grow"></span><a class="muted s" href="#/check">くわしく</a></div><div class="muted s">実力をはかって、学習の開始位置・出題範囲・単語の評価(C・B・A)を自動で決めます。</div><button class="btn pri blk" data-act="ck-placement">チェックを受ける</button></section>`;
  return `<section class="card pad ckcard${ts.due ? ' due' : ''}"><div class="row-h"><b>${icon('target', 18)} ${ts.due ? '定着テスト' : '習熟度'}</b><span class="grow"></span><a class="muted s" href="#/check">くわしく</a></div><div class="muted s">${esc(stateLine(d))}</div>${ts.due ? `<button class="btn pri blk" data-act="ck-test">定着テストを受ける</button>` : ''}</section>`;
}
export { bar as gradeBar, legend as gradeLegend, fmtDate };
