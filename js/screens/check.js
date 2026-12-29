// 習熟度画面: 評価(C/B/A)・習熟度チェック・定着テスト
import { esc } from '../util.js';
import { cfg } from '../store.js';
import * as lib from '../lib.js';
import { LV, plcOf, ckOf } from '../grade.js';
import { testState, stateLine, WD, RECHECK_DAYS, gradeBar, gradeLegend, fmtDate } from '../check.js';
import { icon } from '../ui.js';

export function mount({ d, view, setTop }) {
  setTop({ title: '習熟度', back: '#/study' });
  const sm = lib.summary(d), plc = plcOf(d), ts = testState(d), hist = (ckOf(d).hist || []).slice(0, 6);
  const histRow = h => h.k === 'plc'
    ? `<div class="srsrow"><span class="grow"><b>${fmtDate(h.t)}</b> 習熟度チェック<small class="muted"> ${h.start ? esc(h.start) + ' から開始' : '全範囲OK'}</small></span><span class="muted s">${h.ok}/${h.n}問</span></div>`
    : `<div class="srsrow"><span class="grow"><b>${fmtDate(h.t)}</b> 定着テスト<small class="muted"> ${h.n}語</small></span><span class="muted s">↑${h.up} ↓${h.down}</span></div>`;
  view.innerHTML = `
  <section class="card pad"><div class="row-h"><b>いまの評価</b><span class="grow"></span><span class="muted s">${esc(d.name)} ${sm.words}語</span></div>
    ${gradeBar(sm.lv)}${gradeLegend(sm.lv)}
    <ul class="gdef">${[2, 1, 0].map(i => `<li><i class="gb" style="--c:${LV[i].color}">${LV[i].key}</i><span><b>${LV[i].name}</b> ${esc(LV[i].desc)}</span></li>`).join('')}</ul>
    <div class="muted s">C の語を学習すると B になり、定着テストに合格すると A になります。A になってから${RECHECK_DAYS}日たった語は、定着テストで再確認され、間違えると B に戻ります。</div></section>

  <h3 class="h3">習熟度チェック</h3>
  <section class="card pad sgroup">
    <div class="muted s">${plc ? `前回: ${fmtDate(plc.t)} ${plc.startTitle ? `「${esc(plc.startTitle)}」から開始` : '全範囲が身についていました'}` : 'まだ受けていません。'}</div>
    <div class="muted s">各${d.id === 'eng' ? 'セクション' : '範囲'}から数語ずつ出題して実力をはかり、学習の開始位置・出題範囲・単語の評価(C・B・A)を自動で決めます。</div>
    <button class="btn ${plc ? 'sec' : 'pri'} blk" data-act="ck-placement">${plc ? 'もう一度チェックする' : 'チェックを受ける'}</button>
    <div class="srow inline"><span>出題範囲</span><b class="rngl">${esc(lib.scopeLabel(d))}</b></div>
    ${plc ? `<label class="swrow"><span>範囲を自動で調整する<small>定着テストの後や、範囲の未定着の語がなくなったときに更新します</small></span><input type="checkbox" class="sw" data-act="ck-auto" data-on="change" ${plc.auto ? 'checked' : ''}></label>
    <button class="btn sec blk" data-act="ck-range">いまの評価に合わせて範囲を更新</button>` : ''}
    <button class="btn gh blk" data-act="open-scope">${icon('filter', 16)} 範囲を手動で変更</button>
  </section>

  <h3 class="h3">定着テスト</h3>
  <section class="card pad sgroup${ts.due ? ' ckdue' : ''}">
    <div><b>${esc(stateLine(d))}</b></div>
    <div class="muted s">毎週${WD[cfg.ckDay]}曜日(設定で変更できます)。B の語と、A になってしばらくたった語から出題します。B で正解 → A、A で不正解 → B。今日 B になった語は対象外です。</div>
    <div class="grid3 mini"><div class="stat"><b>${ts.pool.b.length}<small>語</small></b><small>B から出題${ts.pool.bAll > ts.pool.b.length ? `(対象 ${ts.pool.bAll})` : ''}</small></div><div class="stat"><b>${ts.pool.a.length}<small>語</small></b><small>A の再確認${ts.pool.aAll > ts.pool.a.length ? `(対象 ${ts.pool.aAll})` : ''}</small></div><div class="stat"><b>${ts.last ? fmtDate(ts.last) : '—'}</b><small>前回</small></div></div>
    <button class="btn ${ts.due ? 'pri' : 'sec'} blk" data-act="ck-test" ${ts.n ? '' : 'disabled'}>${ts.due ? '定着テストを受ける' : '今すぐ受ける'}${ts.n ? '' : '(対象なし)'}</button>
  </section>
  ${hist.length ? `<h3 class="h3">履歴</h3><section class="card pad">${hist.map(histRow).join('')}</section>` : ''}`;
}
