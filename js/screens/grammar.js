// 文法一覧と、デッキ固有の読みもの画面
import { esc } from '../util.js';
import { icon, acts } from '../ui.js';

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
