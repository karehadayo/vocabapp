// ホーム画面
import { esc, fmtNum, pct, relDay, DAY, dayStart } from '../util.js';
import { cfg } from '../store.js';
import * as stats from '../stats.js';
import * as lib from '../lib.js';
import { icon, ring, stackBar } from '../ui.js';
import { LV } from '../srs.js';

export function homeHTML(d, ctx) {
  const t = stats.today(), st = stats.streak(), sm = lib.summary(d), pl = lib.plan(d), goal = cfg.goal;
  const gp = Math.min(100, pct(t.q, goal)), li = stats.levelInfo(stats.totals().xp);
  const dueN = pl.due.length, newN = pl.newAvail;
  const todoN = dueN + newN, done = todoN === 0;
  const wotd = wordOfDay(d);
  const empty = pl.items.length === 0, tq = stats.totals().q;
  const onb = !ctx.meta.onb && tq < 60 ? `<div class="card pad onb"><div class="row-h"><b>はじめての方へ</b><span class="grow"></span><button class="icon-btn" data-act="hide-onb" aria-label="閉じる">${icon('x', 18)}</button></div><ol><li>「学習をはじめる」を押すと、新しい単語と復習が自動で出題されます。</li><li>間違えた単語は少し後にもう一度出題。覚えるほど復習の間隔が空きます。</li><li>★・メモ・「覚えた」で、自分用に整理できます。</li><li>記録はこの端末に保存されます。ときどきバックアップを。</li></ol></div>` : '';
  const cta = empty
    ? `<div class="hero-msg">出題範囲に単語がありません</div><button class="btn pri lg blk" data-act="open-scope">${icon('filter', 20)} 出題範囲を変更</button>`
    : done
    ? `<div class="hero-msg">今日の分は完了しました 🎉</div><button class="btn pri lg blk" data-act="go-smart" data-ahead="1">${icon('zap', 20)} もっと学習する(先取り)</button>`
    : `<button class="btn pri lg blk" data-act="go-smart">${icon('play', 20)} 学習をはじめる</button>`;
  const lastBackup = ctx.meta.lastBackup, need = sm.seen > 30 && (!lastBackup || Date.now() - lastBackup > 14 * DAY);
  return `
  ${onb}<section class="hero card">
    <div class="hero-l">${ring(gp, { size: 112, stroke: 11, label: t.q, sub: `/ ${goal}問`, color: '#fff' })}</div>
    <div class="hero-r">
      <div class="hero-h">今日の学習</div>
      <div class="chips"><span class="chip due">復習 <b>${dueN}</b></span><span class="chip new">新規 <b>${newN}</b></span></div>
      <div class="muted s">範囲: ${esc(lib.scopeLabel(d))}${pl.freshWords ? ` ・ 未学習 ${pl.freshWords}語` : ''}</div>
    </div>
    <div class="hero-cta">${cta}</div>
  </section>
  ${need ? `<div class="banner" data-act="go-backup">${icon('download', 18)} しばらくバックアップしていません。学習記録を保存しましょう<span class="grow"></span>${icon('right', 18)}</div>` : ''}
  <div class="grid3 mini">
    <div class="stat"><b>${icon('flame', 18, st.cur ? 'flame' : '')}${st.cur}<small>日</small></b><small>連続学習${st.doneToday ? '' : '(今日はまだ)'}</small></div>
    <div class="stat"><b>${sm.lv[3]}<small>語</small></b><small>習得済み</small></div>
    <div class="stat"><b>Lv.${li.n}</b><small>${li.xp - li.lo}/${li.hi - li.lo} XP</small></div>
  </div>
  <h3 class="h3">クイックスタート</h3>
  <div class="tiles">
    ${tile('go-mode', 'flash', 'cards', 'カード学習', 'めくって覚える')}
    ${tile('go-mode', 'choice', 'check', '意味テスト', '4択')}
    ${d.mode('listen') ? tile('go-mode', 'listen', 'ear', '聞き取り', '音声で意味を選ぶ') : tile('go-mode', 'clc', 'list', '例文穴埋め', '空欄に入る語を選ぶ')}
    ${tile('go-weak', '', 'target', '苦手を克服', sm.weak ? `${sm.weak}問` : 'なし', !sm.weak)}
  </div>
  <h3 class="h3">進み具合 <small>${esc(d.name)} ${fmtNum(sm.words)}語</small></h3>
  <div class="card pad">
    ${stackBar([{ v: sm.lv[3], c: 'var(--ok)', l: '習得' }, { v: sm.lv[2], c: 'var(--ac)', l: '復習中' }, { v: sm.lv[1], c: 'var(--warn)', l: '学習中' }, { v: sm.lv[0], c: 'var(--bd2)', l: '未学習' }])}
    <div class="legend">${[3, 2, 1, 0].map(i => `<span><i style="background:${['var(--bd2)', 'var(--warn)', 'var(--ac)', 'var(--ok)'][i]}"></i>${LV[i].name} <b>${sm.lv[i]}</b></span>`).join('')}</div>
    <div class="muted s">明日以降の復習: ${sm.forecast.slice(1).map((n, i) => n).reduce((a, b) => a + b, 0)}問(7日間)</div>
  </div>
  ${wotd ? `<h3 class="h3">今日の一語</h3><a class="card pad wotd" href="#/word/${d.wid(wotd)}"><div class="row-h"><b class="big">${esc(d.title(wotd))}</b><span class="muted">${esc(d.sub(wotd))}</span><span class="grow"></span>${d.tts === false ? '' : `<button class="spk" data-act="spk" data-t="${esc(d.speakText(wotd))}" aria-label="発音">${icon('speaker', 20)}</button>`}</div><div>${esc(d.gloss(wotd))}</div></a>` : ''}
  `;
}
const tile = (act, mode, ic, label, sub, dis = false) => `<button class="tile" data-act="${act}" data-mode="${mode}" ${dis ? 'disabled' : ''}><span class="tile-i">${icon(ic, 24)}</span><b>${label}</b><small>${sub}</small></button>`;
function wordOfDay(d) {
  if (!d.words.length) return null;
  const k = Math.floor(dayStart() / DAY); let h = k * 2654435761 % 4294967296; h = (h >>> 0) % d.words.length;
  return d.words[h];
}
