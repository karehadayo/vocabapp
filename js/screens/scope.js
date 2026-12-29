// 出題範囲の設定シート
import { esc } from '../util.js';
import { scopeOf, setScope, sels } from '../store.js';
import * as lib from '../lib.js';
import { sheet, icon } from '../ui.js';
import { plcOf, savePlc } from '../grade.js';

export function openScope(d, onClose) {
  let sc = scopeOf(d.id);
  const body = () => {
    const n = lib.scopeWordCount(d), sel = sels(d.id);
    return `<div class="scp">
    <div class="scp-n">対象 <b>${n}</b> 語 <span class="muted">/ 全${d.words.length}語</span></div>
    ${d.sections.length > 1 ? `<h4>${d.id === 'eng' ? 'セクション' : '品詞'}</h4><div class="chipbar wrap">${d.sections.map(s => `<button class="chip${sc.secs.includes(s.id) ? ' on' : ''}" data-k="sec" data-v="${esc(s.id)}">${esc(s.title)}</button>`).join('')}</div><div class="muted s">未選択の場合はすべて対象です</div>` : ''}
    <h4>単語番号の範囲</h4><div class="rg"><input id="rf" type="number" inputmode="numeric" placeholder="から" value="${esc(sc.rf)}" aria-label="開始番号"><span>〜</span><input id="rt" type="number" inputmode="numeric" placeholder="まで" value="${esc(sc.rt)}" aria-label="終了番号"></div>
    <h4>条件</h4>
    <label class="swrow"><span>★お気に入りだけ</span><input type="checkbox" class="sw" data-k="fav" ${sc.fav ? 'checked' : ''}></label>
    <label class="swrow"><span>苦手な単語だけ<small>間違えたことがあり、まだ安定していない語</small></span><input type="checkbox" class="sw" data-k="weak" ${sc.weak ? 'checked' : ''}></label>
    <label class="swrow"><span>選んだ単語だけ(${sel.size}語)<small>単語タブの「選択」で選べます</small></span><input type="checkbox" class="sw" data-k="useSel" ${sc.useSel ? 'checked' : ''} ${sel.size ? '' : 'disabled'}></label>
    ${sel.size ? `<button class="btn gh sm" data-k="clearsel">選択をクリア</button>` : ''}
    <div class="foot-row"><button class="btn sec" data-k="reset">リセット</button><button class="btn pri" data-k="done">この範囲で決定</button></div></div>`;
  };
  sheet('', {
    title: '出題範囲', onClose,
    onMount: sh => {
      const draw = () => { sh.body.innerHTML = body(); };
      const save = () => { setScope(d.id, sc); const p = plcOf(d); if (p && p.auto) { p.auto = false; savePlc(d, p); } };
      sh.body.addEventListener('click', e => {
        const b = e.target.closest('[data-k]'); if (!b || b.tagName === 'INPUT') return; const k = b.dataset.k;
        if (k === 'sec') { const v = b.dataset.v; sc.secs = sc.secs.includes(v) ? sc.secs.filter(x => x !== v) : [...sc.secs, v]; save(); draw(); }
        else if (k === 'reset') { sc = { secs: [], rf: '', rt: '', fav: false, useSel: false, weak: false }; save(); draw(); }
        else if (k === 'clearsel') { sels(d.id).clear(); sc.useSel = false; save(); draw(); }
        else if (k === 'done') sh.close();
      });
      sh.body.addEventListener('change', e => { const t = e.target, k = t.dataset.k; if (k && t.type === 'checkbox') { sc[k] = t.checked; save(); draw(); } });
      sh.body.addEventListener('input', e => { const t = e.target; if (t.id === 'rf' || t.id === 'rt') { sc[t.id] = t.value; save(); const c = sh.body.querySelector('.scp-n b'); if (c) c.textContent = lib.scopeWordCount(d); } });
      draw();
    },
  });
}
