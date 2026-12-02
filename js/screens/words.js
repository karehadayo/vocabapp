// 単語タブ: 検索・絞り込み・並べ替えのできる一覧(遅延描画)
import { esc, debounce } from '../util.js';
import { cfg, favs, sels, igns, notes, srsMap, scopeOf, setScope } from '../store.js';
import { levelOf, LV, isWeak } from '../srs.js';
import * as lib from '../lib.js';
import { icon, acts, toast, pagerHTML } from '../ui.js';

export const libState = { q: '', status: 'all', sec: '', sort: 'no', page: 0, select: false, picked: new Set(), deck: '' };
const PAGE = 100;
const STATUS = [['all', 'すべて'], ['new', '未学習'], ['learn', '学習中'], ['review', '復習中'], ['done', '習得'], ['weak', '苦手'], ['fav', '★'], ['note', 'メモ'], ['ign', '除外']];
const SORTS = [['no', '番号順'], ['abc', 'ABC順'], ['weak', '苦手順'], ['recent', '最近学習した順'], ['due', '復習が近い順']];

function matches(d, w, st, ctx) {
  const lv = lib.wordLevel(d, w, ctx.P, ctx.I);
  switch (st.status) {
    case 'new': return lv === 0 && !ctx.I.has(d.wid(w)); case 'learn': return lv === 1; case 'review': return lv === 2; case 'done': return lv === 3;
    case 'weak': return w._items.some(it => isWeak(ctx.P[it.key])); case 'fav': return ctx.F.has(d.wid(w)); case 'note': return !!ctx.N[d.wid(w)]; case 'ign': return ctx.I.has(d.wid(w));
  }
  return true;
}
function sorted(d, arr, st, ctx) {
  const num = w => d.numberOf(w) || 1e9, rec = (w, f, init, pick) => w._items.reduce((a, it) => { const r = ctx.P[it.key]; return r ? pick(a, f(r)) : a; }, init);
  const cmp = {
    no: (a, b) => num(a) - num(b) || d.title(a).localeCompare(d.title(b)),
    abc: (a, b) => d.title(a).localeCompare(d.title(b), 'ja'),
    weak: (a, b) => rec(b, r => r.wrong || 0, 0, (x, y) => x + y) - rec(a, r => r.wrong || 0, 0, (x, y) => x + y) || num(a) - num(b),
    recent: (a, b) => rec(b, r => r.ls || 0, 0, Math.max) - rec(a, r => r.ls || 0, 0, Math.max) || num(a) - num(b),
    due: (a, b) => rec(a, r => r.due, 9e15, Math.min) - rec(b, r => r.due, 9e15, Math.min) || num(a) - num(b),
  }[st.sort] || (() => 0);
  return [...arr].sort(cmp);
}
export function mount({ d, view, setTop, go }) {
  const st = libState;
  if (st.deck !== d.id) { Object.assign(st, { q: '', status: 'all', sec: '', sort: 'no', page: 0, select: false, picked: new Set(), deck: d.id }); }
  setTop({ title: '単語', deck: true });
  view.innerHTML = `
    <div class="searchbox">${icon('search', 18)}<input id="q" type="search" placeholder="検索(単語・意味・例文)" value="${esc(st.q)}" data-act="q" data-on="input" autocomplete="off" aria-label="検索"><button class="icon-btn clr" data-act="qclr" aria-label="クリア" ${st.q ? '' : 'hidden'}>${icon('x', 16)}</button></div>
    <div class="chipbar" role="group" aria-label="絞り込み">${STATUS.map(([k, l]) => `<button class="chip${st.status === k ? ' on' : ''}" data-act="status" data-k="${k}">${l}</button>`).join('')}</div>
    <div class="filters"><select id="sec" data-act="sec" data-on="change" aria-label="セクション"><option value="">全セクション</option>${d.sections.map(s => `<option value="${esc(s.id)}" ${st.sec === s.id ? 'selected' : ''}>${esc(s.title)}</option>`).join('')}</select><select id="sort" data-act="sort" data-on="change" aria-label="並べ替え">${SORTS.map(([k, l]) => `<option value="${k}" ${st.sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn sec sm" id="selbtn" data-act="selmode">${icon('check', 16)} 選択</button></div>
    <div class="cnt-row"><span class="muted s" id="cnt"></span></div><div id="pgtop"></div><div id="list"></div><div id="pgbot"></div><div id="selbar" class="selbar" hidden></div>`;
  const F = favs(d.id), I = igns(d.id), N = notes(d.id), P = srsMap(d.id), ctx = { P, F, I, N };
  let cur = [];
  const compute = () => {
    const k = st.q.trim().toLowerCase();
    cur = d.words.filter(w => (!st.sec || d.sectionOf(w) === st.sec) && (!k || d.searchText(w, k.length >= 2).includes(k)) && matches(d, w, st, ctx));
    cur = sorted(d, cur, st, ctx);
  };
  const row = w => {
    const id = d.wid(w), lv = lib.wordLevel(d, w, P, I), picked = st.picked.has(id);
    return `<a class="wrow${picked ? ' picked' : ''}" href="#/word/${esc(id)}" data-act="wrow" data-id="${esc(id)}">${st.select ? `<span class="chk${picked ? ' on' : ''}">${picked ? icon('check', 16) : ''}</span>` : `<span class="lvdot" style="background:${LV[lv].color}" title="${LV[lv].name}"></span>`}<span class="grow"><span class="wt"><b>${esc(d.title(w))}</b> <small class="muted">${esc(d.sub(w))}</small></span><span class="wg">${esc(d.gloss(w))}</span></span>${F.has(id) ? `<span class="fav">${icon('star', 16, 'fill')}</span>` : ''}${d.numberOf(w) ? `<span class="no">${d.numberOf(w)}</span>` : ''}</a>`;
  };
  const draw = keep => {
    if (!keep) compute();
    const pages = Math.max(1, Math.ceil(cur.length / PAGE)); st.page = Math.min(st.page, pages - 1);
    const list = view.querySelector('#list'); if (!list) return;
    list.innerHTML = cur.slice(st.page * PAGE, st.page * PAGE + PAGE).map(row).join('') || `<div class="empty">${icon('search', 28)}<p>該当する単語がありません</p></div>`;
    view.querySelector('#cnt').textContent = cur.length ? `${cur.length}語(${st.page * PAGE + 1}〜${Math.min(cur.length, st.page * PAGE + PAGE)}番目を表示)` : '0語';
    view.querySelector('#pgtop').innerHTML = pagerHTML(st.page, pages); view.querySelector('#pgbot').innerHTML = pagerHTML(st.page, pages);
    view.querySelector('.clr').hidden = !st.q;
    view.querySelector('#selbtn').classList.toggle('on', st.select);
    const bar = view.querySelector('#selbar'); bar.hidden = !st.select;
    bar.innerHTML = st.select ? `<span class="grow"><b>${st.picked.size}</b>語を選択中</span><button class="btn sec sm" data-act="selall">表示中を全選択</button><button class="btn pri sm" data-act="selgo" ${st.picked.size ? '' : 'disabled'}>この語だけ出題</button><button class="btn gh sm" data-act="selfav" ${st.picked.size ? '' : 'disabled'}>★に追加</button>` : '';
  };
  const onq = debounce(() => { st.q = view.querySelector('#q').value; st.page = 0; draw(); }, 120);
  acts({
    q: onq,
    qclr: () => { st.q = ''; view.querySelector('#q').value = ''; st.page = 0; draw(); },
    status: t => { st.status = t.dataset.k; st.page = 0; view.querySelectorAll('[data-act=status]').forEach(b => b.classList.toggle('on', b === t)); draw(); },
    sec: t => { st.sec = t.value; st.page = 0; draw(); },
    sort: t => { st.sort = t.value; st.page = 0; draw(); },
    pg: t => { st.page = Math.max(0, st.page + +t.dataset.d); draw(true); scrollTo(0, 0); },
    pgsel: t => { st.page = +t.value; draw(true); scrollTo(0, 0); },
    selmode: () => { st.select = !st.select; if (!st.select) st.picked.clear(); draw(true); },
    wrow: (t, e) => { if (e.target.closest('.spk')) { e.preventDefault(); return; } if (st.select) { e.preventDefault(); const id = t.dataset.id, key = isNaN(+id) ? id : +id; st.picked.has(key) ? st.picked.delete(key) : st.picked.add(key); draw(true); } },
    selall: () => { cur.slice(st.page * PAGE, st.page * PAGE + PAGE).forEach(w => st.picked.add(d.wid(w))); draw(true); },
    selgo: () => { sels(d.id).replace([...st.picked]); setScope(d.id, { ...scopeOf(d.id), useSel: true }); toast(`${st.picked.size}語だけを出題します`, { kind: 'ok' }); st.select = false; st.picked.clear(); draw(true); },
    selfav: () => { st.picked.forEach(id => F.add(id)); toast(`${st.picked.size}語を★に追加しました`, { kind: 'ok' }); st.select = false; st.picked.clear(); draw(); },
  });
  draw();
}
