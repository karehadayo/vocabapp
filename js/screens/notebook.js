// 間違いノート
import { esc, relDay } from '../util.js';
import { srsMap, saveSrs } from '../store.js';
import { accuracy } from '../srs.js';
import * as lib from '../lib.js';
import { icon, acts, toast, confirmDlg } from '../ui.js';

export function mount({ d, view, setTop, host }) {
  setTop({ title: '間違いノート', back: '#/study' });
  const draw = () => {
    const Pm = srsMap(d.id);
    const its = d.items.filter(it => Pm[it.key] && (Pm[it.key].wrong || 0) > 0).sort((a, b) => (Pm[b.key].lw || 0) - (Pm[a.key].lw || 0));
    const weak = lib.weakItems(d).length;
    view.innerHTML = `<p class="muted">間違えたことのある単語が新しい順に並びます。安定して正解できるようになったら「外す」でノートから消せます。</p>
    <div class="foot-row"><button class="btn pri" data-act="nb-test" ${weak ? '' : 'disabled'}>${icon('target', 18)} 苦手をテスト(${weak})</button><button class="btn sec" data-act="nb-clear" ${its.length ? '' : 'disabled'}>すべて外す</button></div>
    ${its.length ? `<div class="card list">${its.map(it => { const r = Pm[it.key], a = accuracy(r); return `<div class="row"><a class="grow" href="#/word/${esc(it.wid)}"><b>${esc(d.title(it.w))}</b> <small class="muted">${esc(d.sub(it.w))}</small><div class="muted s">${esc(d.mean(it))}</div><div class="muted xs">×${r.wrong}回 ・ 正答率${a}% ・ ${r.lw ? relDay(r.lw) === '今日' ? '今日' : '最後に間違えた日 ' + new Date(r.lw).toLocaleDateString('ja-JP') : ''}</div></a><button class="btn gh sm" data-act="nb-out" data-k="${esc(it.key)}">外す</button></div>`; }).join('')}</div>` : `<div class="empty">${icon('check', 32)}<p>間違いノートは空です。<br>この調子!</p></div>`}`;
  };
  acts({
    'nb-test': () => host.startWeak(d),
    'nb-out': t => { const Pm = srsMap(d.id), r = Pm[t.dataset.k]; if (r) { r.wrong = 0; saveSrs(d.id); } draw(); },
    'nb-clear': async () => { if (!await confirmDlg('すべて外しますか?', 'ノートの記録(間違えた回数)を0に戻します。', '外す', true)) return; const Pm = srsMap(d.id); Object.values(Pm).forEach(r => r.wrong = 0); saveSrs(d.id); toast('ノートを空にしました'); draw(); },
  });
  draw();
}
