// 文法一覧と、デッキ固有の読みもの画面
import { esc } from '../util.js';
import { icon, acts, pagerHTML } from '../ui.js';

const tbl = t => `<div class="tblwrap"><table class="tbl"><tr><th>種類</th><th>はたらき・形</th><th>例</th></tr>${t.map(r => `<tr><td>${esc(r.c)}</td><td>${esc(r.h)}</td><td>${esc(r.r)}</td></tr>`).join('')}</table></div>`;
export function mountGrammar({ d, view, setTop }) {
  setTop({ title: '文法一覧', back: '#/study' });
  view.innerHTML = `<div class="searchbox">${icon('search', 18)}<input id="q" type="search" placeholder="検索" data-act="q" data-on="input" autocomplete="off"></div><div id="ls"></div>`;
  const draw = () => {
    const k = view.querySelector('#q').value.trim().toLowerCase();
    const gs = d.grammar.filter(g => !k || JSON.stringify(g).toLowerCase().includes(k));
    view.querySelector('#ls').innerHTML = gs.map(g => `<details class="card gsec" ${k ? 'open' : ''}><summary>${esc(g.h)}</summary><div class="gbody">${(g.l || []).map(x => `<p>${esc(x)}</p>`).join('')}${g.tb ? tbl(g.tb) : ''}</div></details>`).join('') || '<div class="empty"><p>該当なし</p></div>';
  };
  acts({ q: draw }); draw();
}
export function mountExtra({ d, view, setTop, id }) {
  const x = d.extras.find(e => e.id === id);
  setTop({ title: x ? x.label : '', back: '#/study' });
  if (!x) { view.innerHTML = '<div class="empty"><p>ページが見つかりません</p></div>'; acts({}); return; }
  x.render(view, { acts });
}

// 例文一覧(100件ずつページ分け・検索つき)。rows: [{k: 検索用の小文字テキスト, html}]
export function sentenceList(el, { acts, rows }) {
  let q = '', page = 0; const PAGE = 100;
  el.innerHTML = `<div class="searchbox">${icon('search', 18)}<input id="q" type="search" placeholder="検索(例文・和訳・単語)" data-act="q" data-on="input" autocomplete="off"></div><div class="muted s" id="cnt"></div><div id="pgt"></div><div class="card list" id="ls"></div><div id="pgb"></div>`;
  const draw = () => {
    const k = q.trim().toLowerCase(), f = k ? rows.filter(r => r.k.includes(k)) : rows, pages = Math.max(1, Math.ceil(f.length / PAGE));
    page = Math.min(page, pages - 1);
    el.querySelector('#cnt').textContent = `${f.length}文`;
    el.querySelector('#ls').innerHTML = f.slice(page * PAGE, page * PAGE + PAGE).map(r => `<div class="sentrow">${r.html}</div>`).join('') || '<div class="empty"><p>該当なし</p></div>';
    el.querySelector('#pgt').innerHTML = pagerHTML(page, pages); el.querySelector('#pgb').innerHTML = pagerHTML(page, pages);
  };
  acts({ q: () => { q = el.querySelector('#q').value; page = 0; draw(); }, pg: t => { page = Math.max(0, page + +t.dataset.d); draw(); scrollTo(0, 0); }, pgsel: t => { page = +t.value; draw(); scrollTo(0, 0); } });
  draw();
}
