// 学習タブ: 出題モードの一覧とセッション設定
import { esc } from '../util.js';
import { cfg } from '../store.js';
import * as lib from '../lib.js';
import { icon } from '../ui.js';

const CATS = { learn: '覚える', test: 'テスト形式', audio: 'リスニング・スピーキング', skill: '語彙力・文法力' };
export function studyHTML(d) {
  const sm = lib.summary(d), items = lib.scopeItems(d), pl = lib.plan(d);
  const cats = Object.keys(CATS).map(c => {
    const ms = d.modes.filter(m => m.cat === c); if (!ms.length) return '';
    return `<h3 class="h3">${CATS[c]}</h3><div class="mlist">${ms.map(m => { const n = lib.availFor(d, m.id, items), dis = n === 0; return `<button class="mrow" data-act="go-mode" data-mode="${m.id}" ${dis ? 'disabled' : ''}><span class="mi">${icon(m.icon, 22)}</span><span class="grow"><b>${esc(m.label)}</b><small>${esc(m.desc)}${dis ? ' (対象なし)' : ''}</small></span>${icon('right', 18)}</button>`; }).join('')}</div>`;
  }).join('');
  return `
  <section class="card pad scopecard"><div class="row-h"><div class="grow"><small class="muted">出題範囲</small><div><b>${esc(lib.scopeLabel(d))}</b> <span class="muted">${lib.scopeWordCount(d)}語</span></div></div><button class="btn sec sm" data-act="open-scope">${icon('filter', 16)} 変更</button></div></section>
  <section class="card pad"><div class="grow"><small class="muted">1回の問題数</small></div><div class="seg" role="group" aria-label="問題数">${[5, 10, 20, 30, 50].map(n => `<button class="${cfg.len === n ? 'on' : ''}" data-act="set-len" data-v="${n}">${n}</button>`).join('')}</div></section>
  <h3 class="h3">おすすめ</h3>
  <div class="mlist">
    <button class="mrow hi" data-act="go-smart"><span class="mi">${icon('zap', 22)}</span><span class="grow"><b>今日の学習</b><small>復習 ${pl.due.length} + 新規 ${pl.newAvail}・習熟度に合わせて出題</small></span>${icon('right', 18)}</button>
    <button class="mrow" data-act="go-check"><span class="mi">${icon('target', 22)}</span><span class="grow"><b>習熟度チェック・定着テスト</b><small>実力判定 / 評価(C・B・A)の確認 / 毎週の定着テスト</small></span>${icon('right', 18)}</button>
    <button class="mrow" data-act="go-weak" ${sm.weak ? '' : 'disabled'}><span class="mi">${icon('target', 22)}</span><span class="grow"><b>苦手を克服</b><small>間違えた単語 ${sm.weak}問</small></span>${icon('right', 18)}</button>
    <button class="mrow" data-act="go-notebook"><span class="mi">${icon('note', 22)}</span><span class="grow"><b>間違いノート</b><small>間違えた語の一覧と復習</small></span>${icon('right', 18)}</button>
    <button class="mrow" data-act="go-fav"><span class="mi">${icon('star', 22)}</span><span class="grow"><b>お気に入りを復習</b><small>★をつけた単語だけ</small></span>${icon('right', 18)}</button>
  </div>
  ${cats}
  <h3 class="h3">チャレンジ</h3>
  <div class="mlist">
    <button class="mrow" data-act="go-exam"><span class="mi">${icon('trophy', 22)}</span><span class="grow"><b>模擬テスト</b><small>${cfg.exam}問・解答後の答え合わせ</small></span>${icon('right', 18)}</button>
    <button class="mrow" data-act="go-ta"><span class="mi">${icon('timer', 22)}</span><span class="grow"><b>タイムアタック</b><small>60秒で何問解ける?</small></span>${icon('right', 18)}</button>
  </div>
  ${d.extras.length || true ? `<h3 class="h3">読みもの</h3><div class="mlist">${d.extras.map(x => `<button class="mrow" data-act="go-extra" data-id="${x.id}"><span class="mi">${icon(x.icon, 22)}</span><span class="grow"><b>${esc(x.label)}</b><small>${esc(x.desc)}</small></span>${icon('right', 18)}</button>`).join('')}<button class="mrow" data-act="go-grammar"><span class="mi">${icon('book', 22)}</span><span class="grow"><b>文法一覧</b><small>要点をまとめて確認</small></span>${icon('right', 18)}</button></div>` : ''}
  `;
}
