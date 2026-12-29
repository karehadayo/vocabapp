// 単語の詳細画面
import { esc, relDay, fmtNum } from '../util.js';
import { favs, igns, notes, saveNotes, srsMap, saveSrs } from '../store.js';
import { accuracy, isWeak } from '../srs.js';
import { LV, resetWord } from '../grade.js';
import * as lib from '../lib.js';
import { icon, acts, toast, confirmDlg } from '../ui.js';
import { speak } from '../audio.js';

export function mount({ d, view, setTop, go, id, host }) {
  const w = d.byId(id);
  if (!w) { setTop({ title: '単語', back: '#/words' }); view.innerHTML = `<div class="empty">${icon('search', 28)}<p>単語が見つかりません</p><a class="btn sec" href="#/words">一覧へ</a></div>`; acts({}); return; }
  const wid = d.wid(w), F = favs(d.id), I = igns(d.id);
  const order = d.words.slice().sort((a, b) => (d.numberOf(a) || 1e9) - (d.numberOf(b) || 1e9)), ix = order.indexOf(w), prev = order[ix - 1], nextW = order[ix + 1];
  setTop({ title: '', back: '#/words' });
  const draw = () => {
    const Pm = srsMap(d.id), lv = lib.wordLevel(d, w), nt = notes(d.id)[wid] || '';
    view.innerHTML = `
    <section class="dhead card pad">
      <div class="dtop"><div class="grow"><div class="dword">${esc(d.title(w))}</div><div class="dsub">${esc(d.sub(w))}</div></div>
        <div class="dbtns">${d.tts === false ? '' : `<button class="icon-btn round" data-act="d-play" aria-label="発音">${icon('speaker', 22)}</button><button class="icon-btn round" data-act="d-slow" aria-label="ゆっくり発音">${icon('slow', 22)}</button>`}<button class="icon-btn round fav-b${F.has(wid) ? ' on' : ''}" data-act="d-fav" aria-label="お気に入り">${icon('star', 22, F.has(wid) ? 'fill' : '')}</button></div></div>
      <div class="chips"><span class="chip lvc" style="--c:${LV[lv].color}">${LV[lv].label}</span>${d.numberOf(w) ? `<span class="chip">No.${d.numberOf(w)}</span>` : ''}${d.sectionTitle(d.sectionOf(w)) ? `<span class="chip">${esc(d.sectionTitle(d.sectionOf(w)))}</span>` : ''}${I.has(wid) ? '<span class="chip">除外中</span>' : ''}</div>
    </section>
    ${d.detailHTML(w)}
    <section class="dsec"><h4>学習の記録</h4>${w._items.map(it => { const r = Pm[it.key], a = accuracy(r); return `<div class="srsrow"><span class="grow">${w._items.length > 1 ? `<b>${esc(d.mean ? d.mean(it).slice(0, 18) : '')}</b>` : '<b>この単語</b>'}<small class="muted"> ${r ? `次回 ${r.due <= Date.now() ? '今日' : relDay(r.due)}${isWeak(r) ? '・苦手' : ''}` : '未学習'}</small></span><span class="muted s">${r ? `${r.t || 0}回 ${a === null ? '' : a + '%'}` : ''}</span></div>`; }).join('')}</section>
    <section class="dsec"><h4>メモ</h4><textarea id="nt" class="ta" rows="3" placeholder="覚え方・気づいたことなど" data-act="d-note" data-on="change">${esc(nt)}</textarea></section>
    <div class="dact"><button class="btn pri lg blk" data-act="d-practice">${icon('play', 20)} この単語を練習する</button><div class="foot-row"><button class="btn sec" data-act="d-ign">${I.has(wid) ? '出題に戻す' : '覚えた(出題しない)'}</button><button class="btn sec" data-act="d-reset" ${w._items.some(it => Pm[it.key]) ? '' : 'disabled'}>記録をリセット</button></div></div>
    <div class="pn"><a class="btn gh" ${prev ? `href="#/word/${d.wid(prev)}"` : 'aria-disabled="true"'}>${icon('left', 18)} ${prev ? esc(d.title(prev)) : ''}</a><a class="btn gh" ${nextW ? `href="#/word/${d.wid(nextW)}"` : 'aria-disabled="true"'}>${nextW ? esc(d.title(nextW)) : ''} ${icon('right', 18)}</a></div>`;
  };
  acts({
    'd-play': () => speak(d.speakText(w), { lang: d.lang }),
    'd-slow': () => speak(d.speakText(w), { lang: d.lang, slow: true }),
    'd-fav': () => { const on = F.toggle(wid); toast(on ? '★に追加しました' : '★を外しました'); draw(); },
    'd-note': t => { const all = notes(d.id), v = t.value.trim(); if (v) all[wid] = v; else delete all[wid]; saveNotes(d.id); toast('メモを保存しました', { kind: 'ok', ms: 1400 }); },
    'd-ign': () => { const on = I.toggle(wid); toast(on ? 'この単語は出題されなくなります' : '出題に戻しました'); draw(); },
    'd-reset': async () => { if (!await confirmDlg('この単語の記録をリセット', '学習の進み具合を消して、C 未定着に戻します。', 'リセット', true)) return; const Pm = srsMap(d.id); w._items.forEach(it => delete Pm[it.key]); saveSrs(d.id); resetWord(d, wid); toast('リセットしました'); draw(); },
    'd-practice': () => host.startWord(d, w),
  });
  draw();
}
